import { Router, Request, Response, NextFunction } from 'express';
import { db } from '../db/store';
import { AuthenticatedRequest, authenticate } from '../utils/auth';
import { SocketManager } from '../sockets/socketHandler';
import {
  ALL_ANNOUNCEMENT_PERMISSIONS,
  DEFAULT_DESIGNATION_PERMISSIONS,
  INSTITUTION_TIMEZONE,
  OFFICIAL_CATEGORIES,
  OFFICIAL_DESIGNATIONS,
  STUDENT_GROUPS,
  computeAnnouncementAnalytics,
  deriveLegacyTargetRole,
  dispatchAnnouncementNotificationsBatched,
  getUserPublisherAuthority,
  hasPermission,
  isUserEligibleForAnnouncement,
  logAnnouncementAudit,
  normalizeCategory,
  normalizeInstitutionId,
  normalizePriority,
  parseInstitutionalDate,
  processScheduledAndExpiredAnnouncements,
  resolveTargetUsers,
  sanitizeText,
  validatePublisherScope,
} from '../services/announcementService';
import {
  Announcement,
  AnnouncementAttachment,
  AnnouncementAudienceType,
  AnnouncementPermission,
  AnnouncementStatus,
  OfficialAnnouncementCategory,
  OfficialDesignation,
  PublisherPermissionRecord,
} from '../../../src/shared/types';

// Lightweight per-user sliding-window rate limiter for write/upload endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const key = `${req.user?.id || req.ip}:${req.path}`;
    const now = Date.now();
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets) {
        if (now > v.resetAt) rateBuckets.delete(k);
      }
    }
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxRequests) {
      return res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many announcement requests. Please wait a moment and try again.',
        },
      });
    }
    bucket.count += 1;
    return next();
  };
}

function validateAttachmentList(rawList: unknown, userId: string, nowIso: string): AnnouncementAttachment[] {
  if (!Array.isArray(rawList)) return [];
  const valid: AnnouncementAttachment[] = [];
  for (const att of rawList.slice(0, 5)) {
    if (!att || typeof att.url !== 'string' || typeof att.name !== 'string') continue;
    const cleanName = sanitizeText(att.name, 180);
    if (!cleanName || BLOCKED_EXTENSIONS.some((ext) => cleanName.toLowerCase().endsWith(ext))) {
      continue;
    }
    const url = att.url.trim();
    if (url.startsWith('data:')) {
      const base64Part = url.includes(',') ? url.split(',')[1] : '';
      const sizeBytes = Math.round(base64Part.length * 0.75);
      if (!base64Part || sizeBytes > 10 * 1024 * 1024) continue;
      const detectedMime = detectAttachmentMime(url, cleanName);
      if (!ALLOWED_ATTACHMENT_MIMES.has(detectedMime)) continue;
      valid.push({
        id: sanitizeText(att.id || `att_${Date.now()}_${valid.length}`, 80),
        name: cleanName,
        url,
        mimeType: detectedMime,
        size: sizeBytes,
        uploadedAt: typeof att.uploadedAt === 'string' ? att.uploadedAt : nowIso,
        uploadedBy: userId,
      });
    } else {
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
        valid.push({
          id: sanitizeText(att.id || `att_${Date.now()}_${valid.length}`, 80),
          name: cleanName,
          url: parsed.toString(),
          mimeType: sanitizeText(att.mimeType || 'application/octet-stream', 120),
          size: Number(att.size) || 0,
          uploadedAt: typeof att.uploadedAt === 'string' ? att.uploadedAt : nowIso,
          uploadedBy: userId,
        });
      } catch {
        continue;
      }
    }
  }
  return valid;
}

function detectAttachmentMime(dataUri: string, fileName: string): string {
  const headerMatch = /^data:([^;]+);base64,/i.exec(dataUri);
  const declaredMime = headerMatch ? headerMatch[1].toLowerCase() : '';
  const base64Data = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
  const buf = Buffer.from(base64Data.substring(0, 32), 'base64');
  const hex = buf.toString('hex').toUpperCase();

  if (hex.startsWith('25504446')) return 'application/pdf';
  if (hex.startsWith('FFD8FF')) return 'image/jpeg';
  if (hex.startsWith('89504E47')) return 'image/png';
  if (hex.startsWith('52494646') && hex.substring(16, 24) === '57454250') return 'image/webp';
  // DOCX (ZIP PK header) or DOC (OLE2 D0CF11E0)
  if (hex.startsWith('504B0304') && fileName.toLowerCase().endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (hex.startsWith('D0CF11E0') && fileName.toLowerCase().endsWith('.doc')) {
    return 'application/msword';
  }
  if (declaredMime === 'text/plain' && fileName.toLowerCase().endsWith('.txt')) {
    return 'text/plain';
  }
  return 'unknown';
}

const ALLOWED_ATTACHMENT_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

const BLOCKED_EXTENSIONS = ['.exe', '.sh', '.bat', '.cmd', '.js', '.mjs', '.html', '.htm', '.svg', '.php', '.ps1'];

function paginateList<T>(list: T[], pageRaw?: any, limitRaw?: any) {
  const page = Math.max(1, parseInt(String(pageRaw || '1'), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(limitRaw || '15'), 10) || 15));
  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  return {
    data: list.slice(start, start + limit),
    pagination: { page, limit, total, totalPages },
  };
}

function hydrateForUser(ann: Announcement, userId: string): Announcement {
  const readRec = db.getAnnouncementReads(ann.id, userId)[0];
  const ackRec = db.getAnnouncementAcknowledgements(ann.id, userId)[0];
  return {
    ...ann,
    isRead: Boolean(readRec),
    readAt: readRec?.readAt,
    isAcknowledged: Boolean(ackRec),
    acknowledgedAt: ackRec?.acknowledgedAt,
  };
}

function hydrateSummaryStats(ann: Announcement): Announcement {
  const targeted = resolveTargetUsers(ann);
  const targetIds = new Set(targeted.map((u) => u.id));
  const readCount = db.getAnnouncementReads(ann.id).filter((r) => targetIds.has(r.userId)).length;
  const ackCount = db
    .getAnnouncementAcknowledgements(ann.id)
    .filter((a) => targetIds.has(a.userId)).length;
  const totalTargeted = targeted.length;
  return {
    ...ann,
    stats: {
      totalTargeted,
      readCount,
      acknowledgedCount: ackCount,
      unacknowledgedCount: Math.max(0, totalTargeted - ackCount),
      readPercentage: totalTargeted > 0 ? Math.round((readCount / totalTargeted) * 100) : 0,
      acknowledgementPercentage: totalTargeted > 0 ? Math.round((ackCount / totalTargeted) * 100) : 0,
    },
  };
}

export function createAnnouncementsRouter(socketManager?: SocketManager): Router {
  const router = Router();

  // =========================================================================
  // 1. CURRENT USER AUTHORITY & METADATA
  // =========================================================================
  router.get('/my-authority', authenticate, (req: AuthenticatedRequest, res: Response) => {
    processScheduledAndExpiredAnnouncements(socketManager);
    const user = req.user!;
    const authority = getUserPublisherAuthority(user);
    return res.json({
      success: true,
      data: {
        ...authority,
        timezone: INSTITUTION_TIMEZONE,
        availableDesignations: OFFICIAL_DESIGNATIONS,
        availableCategories:
          authority.allowedCategories && authority.allowedCategories.length > 0
            ? authority.allowedCategories
            : OFFICIAL_CATEGORIES,
        allCategories: OFFICIAL_CATEGORIES,
        allPermissions: ALL_ANNOUNCEMENT_PERMISSIONS,
        defaultDesignationPermissions: DEFAULT_DESIGNATION_PERMISSIONS,
        studentGroups: STUDENT_GROUPS,
      },
    });
  });

  // =========================================================================
  // 2. PUBLISHER PERMISSIONS MANAGEMENT (Principal / College Admin)
  // =========================================================================
  router.get('/publishers', authenticate, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const authority = getUserPublisherAuthority(user);
    if (!hasPermission(authority, 'announcement.manage.publishers')) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Only authorized administrators or the Principal can view and manage publishers.',
        },
      });
    }

    const instId = authority.institutionId;
    const records = db.getAnnouncementPublishers(instId).map((rec) => {
      const targetUser = db.getUserById(rec.userId);
      return {
        ...rec,
        user: targetUser
          ? {
              id: targetUser.id,
              name: targetUser.name,
              email: targetUser.email,
              role: targetUser.role,
              department: targetUser.department,
              avatar: targetUser.avatar,
              facultyId: targetUser.facultyId,
            }
          : undefined,
      };
    });

    const eligibleUsers = db
      .getUsers()
      .filter(
        (u) =>
          normalizeInstitutionId(u.institutionId) === instId &&
          u.role !== 'STUDENT' &&
          u.status === 'ACTIVE'
      )
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        department: u.department,
        designation: u.designation,
        facultyId: u.facultyId,
        avatar: u.avatar,
      }));

    const auditLogs = db.getAnnouncementAuditLogs({ institutionId: instId, limit: 40 }).filter((l) =>
      l.action.startsWith('PUBLISHER_')
    );

    return res.json({
      success: true,
      data: {
        publishers: records,
        eligibleUsers,
        designations: OFFICIAL_DESIGNATIONS,
        allPermissions: ALL_ANNOUNCEMENT_PERMISSIONS,
        defaultDesignationPermissions: DEFAULT_DESIGNATION_PERMISSIONS,
        auditLogs,
      },
    });
  });

  router.post(
    '/publishers',
    authenticate,
    rateLimit(30, 60_000),
    (req: AuthenticatedRequest, res: Response) => {
      const actor = req.user!;
      const authority = getUserPublisherAuthority(actor);
      if (!hasPermission(authority, 'announcement.manage.publishers')) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'You do not have permission to grant official publisher authority.',
          },
        });
      }

      const { userId, designation, permissions, allowedDepartments, allowedCategories, notes } = req.body;
      if (!userId || !designation || !OFFICIAL_DESIGNATIONS.includes(designation)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'A valid target userId and official designation are required.',
          },
        });
      }

      const targetUser = db.getUserById(userId);
      if (!targetUser) {
        return res.status(404).json({
          success: false,
          error: { code: 'USER_NOT_FOUND', message: 'Target user not found.' },
        });
      }

      if (normalizeInstitutionId(targetUser.institutionId) !== authority.institutionId) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'CROSS_INSTITUTION_DENIED',
            message: 'Cannot grant permissions to a user outside your institution.',
          },
        });
      }

      if (targetUser.role === 'STUDENT') {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_TARGET_ROLE',
            message: 'Students cannot be granted official announcement publishing authority.',
          },
        });
      }

      const defaultBundle = DEFAULT_DESIGNATION_PERMISSIONS[designation as OfficialDesignation];
      const validPermissions: AnnouncementPermission[] = Array.isArray(permissions)
        ? permissions.filter((p): p is AnnouncementPermission =>
            ALL_ANNOUNCEMENT_PERMISSIONS.includes(p)
          )
        : defaultBundle.permissions;

      if (validPermissions.length === 0) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'At least one valid permission must be selected.' },
        });
      }

      const cleanDepts = Array.isArray(allowedDepartments)
        ? allowedDepartments.map((d: any) => sanitizeText(d, 120)).filter(Boolean)
        : designation === 'HOD' && targetUser.department
        ? [targetUser.department]
        : [];

      const cleanCategories = Array.isArray(allowedCategories)
        ? allowedCategories.filter((c): c is OfficialAnnouncementCategory =>
            OFFICIAL_CATEGORIES.includes(c)
          )
        : defaultBundle.allowedCategories;

      // Update if record already exists for this user in this institution
      const existing = db.getAnnouncementPublisherByUserId(userId, authority.institutionId);
      if (existing) {
        const prev = { ...existing };
        const updated = db.updateAnnouncementPublisher(existing.id, {
          designation,
          permissions: validPermissions,
          allowedDepartments: cleanDepts,
          allowedCategories: cleanCategories,
          isActive: true,
          grantedBy: actor.id,
          grantedByName: actor.name,
          notes: sanitizeText(notes, 300),
        });
        logAnnouncementAudit({
          publisherPermissionId: existing.id,
          actor,
          action: 'PUBLISHER_UPDATED',
          previousValues: {
            designation: prev.designation,
            permissions: prev.permissions,
            allowedDepartments: prev.allowedDepartments,
            isActive: prev.isActive,
          },
          newValues: {
            designation,
            permissions: validPermissions,
            allowedDepartments: cleanDepts,
            isActive: true,
          },
        });
        return res.json({ success: true, data: updated, message: 'Publisher permissions updated.' });
      }

      const now = new Date().toISOString();
      const record: PublisherPermissionRecord = {
        id: `pub_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        userId: targetUser.id,
        institutionId: authority.institutionId,
        designation,
        permissions: validPermissions,
        allowedDepartments: cleanDepts,
        allowedCategories: cleanCategories,
        isActive: true,
        grantedBy: actor.id,
        grantedByName: actor.name,
        notes: sanitizeText(notes, 300),
        createdAt: now,
        updatedAt: now,
      };

      const saved = db.createAnnouncementPublisher(record);
      logAnnouncementAudit({
        publisherPermissionId: saved.id,
        actor,
        action: 'PUBLISHER_GRANTED',
        newValues: {
          userId: targetUser.id,
          userName: targetUser.name,
          designation,
          permissions: validPermissions,
          allowedDepartments: cleanDepts,
        },
      });

      return res.status(201).json({
        success: true,
        data: saved,
        message: `Publisher authority granted to ${targetUser.name} as ${designation}.`,
      });
    }
  );

  router.patch(
    '/publishers/:id',
    authenticate,
    rateLimit(30, 60_000),
    (req: AuthenticatedRequest, res: Response) => {
      const actor = req.user!;
      const authority = getUserPublisherAuthority(actor);
      if (!hasPermission(authority, 'announcement.manage.publishers')) {
        return res.status(403).json({
          success: false,
          error: { code: 'FORBIDDEN', message: 'Not authorized to modify publisher permissions.' },
        });
      }

      const existing = db.getAnnouncementPublisherById(req.params.id);
      if (!existing || existing.institutionId !== authority.institutionId) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Publisher record not found.' },
        });
      }

      const { designation, permissions, allowedDepartments, allowedCategories, isActive, notes } = req.body;
      const updates: Partial<PublisherPermissionRecord> = {};

      if (designation !== undefined) {
        if (!OFFICIAL_DESIGNATIONS.includes(designation)) {
          return res.status(400).json({
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Invalid official designation.' },
          });
        }
        updates.designation = designation;
      }
      if (Array.isArray(permissions)) {
        updates.permissions = permissions.filter((p): p is AnnouncementPermission =>
          ALL_ANNOUNCEMENT_PERMISSIONS.includes(p)
        );
      }
      if (Array.isArray(allowedDepartments)) {
        updates.allowedDepartments = allowedDepartments
          .map((d: any) => sanitizeText(d, 120))
          .filter(Boolean);
      }
      if (Array.isArray(allowedCategories)) {
        updates.allowedCategories = allowedCategories.filter((c): c is OfficialAnnouncementCategory =>
          OFFICIAL_CATEGORIES.includes(c)
        );
      } else if (allowedCategories === null) {
        updates.allowedCategories = undefined;
      }
      if (typeof isActive === 'boolean') {
        updates.isActive = isActive;
      }
      if (notes !== undefined) {
        updates.notes = sanitizeText(notes, 300);
      }

      const prev = { ...existing };
      const updated = db.updateAnnouncementPublisher(existing.id, updates);

      logAnnouncementAudit({
        publisherPermissionId: existing.id,
        actor,
        action: updates.isActive === false ? 'PUBLISHER_REVOKED' : 'PUBLISHER_UPDATED',
        previousValues: {
          designation: prev.designation,
          permissions: prev.permissions,
          allowedDepartments: prev.allowedDepartments,
          isActive: prev.isActive,
        },
        newValues: updates,
      });

      return res.json({ success: true, data: updated });
    }
  );

  router.delete(
    '/publishers/:id',
    authenticate,
    rateLimit(30, 60_000),
    (req: AuthenticatedRequest, res: Response) => {
      const actor = req.user!;
      const authority = getUserPublisherAuthority(actor);
      if (!hasPermission(authority, 'announcement.manage.publishers')) {
        return res.status(403).json({
          success: false,
          error: { code: 'FORBIDDEN', message: 'Not authorized to revoke publisher permissions.' },
        });
      }

      const existing = db.getAnnouncementPublisherById(req.params.id);
      if (!existing || existing.institutionId !== authority.institutionId) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Publisher record not found.' },
        });
      }

      // Soft-revoke via isActive=false if admin self-record or preserve explicit revocation record
      // so fallback admin auto-grant does not silently re-enable revoked users
      const updated = db.updateAnnouncementPublisher(existing.id, { isActive: false, permissions: [] });
      logAnnouncementAudit({
        publisherPermissionId: existing.id,
        actor,
        action: 'PUBLISHER_REVOKED',
        previousValues: {
          userId: existing.userId,
          designation: existing.designation,
          permissions: existing.permissions,
        },
        newValues: { isActive: false, permissions: [] },
      });

      return res.json({
        success: true,
        data: updated,
        message: 'Publisher permissions revoked and recorded in audit trail.',
      });
    }
  );

  // =========================================================================
  // 3. SECURE ATTACHMENT UPLOAD FOR OFFICIAL CIRCULARS
  // =========================================================================
  router.post(
    '/upload-attachment',
    authenticate,
    rateLimit(25, 60_000),
    (req: AuthenticatedRequest, res: Response) => {
      const user = req.user!;
      const authority = getUserPublisherAuthority(user);
      if (!hasPermission(authority, 'announcement.create')) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Only authorized announcement publishers can upload official circular attachments.',
          },
        });
      }

      const { name, dataUri } = req.body;
      const cleanName = sanitizeText(name || 'official-circular.pdf', 180);
      if (!dataUri || typeof dataUri !== 'string') {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'File content (dataUri) is required.' },
        });
      }

      const lowerName = cleanName.toLowerCase();
      if (BLOCKED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
        return res.status(400).json({
          success: false,
          error: { code: 'BLOCKED_FILE_TYPE', message: 'Executable or script files are not allowed.' },
        });
      }

      const base64Part = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
      const sizeBytes = Math.round(base64Part.length * 0.75);
      const maxBytes = 10 * 1024 * 1024; // 10 MB
      if (sizeBytes > maxBytes) {
        return res.status(400).json({
          success: false,
          error: { code: 'FILE_TOO_LARGE', message: 'Official circular attachments cannot exceed 10 MB.' },
        });
      }

      const detectedMime = detectAttachmentMime(dataUri, cleanName);
      if (!ALLOWED_ATTACHMENT_MIMES.has(detectedMime)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_FILE_TYPE',
            message: 'Only PDF, JPG, PNG, WEBP, DOC, DOCX, or TXT files are permitted for circulars.',
          },
        });
      }

      const attachment: AnnouncementAttachment = {
        id: `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: cleanName,
        url: dataUri,
        mimeType: detectedMime,
        size: sizeBytes,
        uploadedAt: new Date().toISOString(),
        uploadedBy: user.id,
      };

      return res.status(201).json({ success: true, data: attachment });
    }
  );

  // =========================================================================
  // 4. STUDENT / CAMPUS OFFICIAL ANNOUNCEMENT FEED
  // =========================================================================
  router.get('/student/feed', authenticate, (req: AuthenticatedRequest, res: Response) => {
    processScheduledAndExpiredAnnouncements(socketManager);
    const user = req.user!;
    const instId = normalizeInstitutionId(user.institutionId);
    const {
      category,
      priority,
      search,
      unreadOnly,
      requiresAckOnly,
      includeHistory,
      page,
      limit,
    } = req.query;

    const showHistory = includeHistory === 'true';

    let eligible = db.getAllAnnouncements().filter((a) => {
      if (normalizeInstitutionId(a.institutionId) !== instId) return false;
      if (!isUserEligibleForAnnouncement(user, a)) return false;

      if (showHistory) {
        return a.status === 'EXPIRED' || a.status === 'CANCELLED' || a.status === 'ARCHIVED';
      }
      // Active feed shows PUBLISHED notices plus CANCELLED notices that had already been published
      if (a.status === 'PUBLISHED') return true;
      if (a.status === 'CANCELLED' && a.publishedAt) return true;
      return false;
    });

    // Hydrate read & acknowledgement state for current user
    let hydrated = eligible.map((a) => hydrateForUser(a, user.id));

    // Calculate summary counters before search/category filtering
    const activeEligible = db
      .getAllAnnouncements()
      .filter(
        (a) =>
          normalizeInstitutionId(a.institutionId) === instId &&
          a.status === 'PUBLISHED' &&
          isUserEligibleForAnnouncement(user, a)
      )
      .map((a) => hydrateForUser(a, user.id));

    const unreadCount = activeEligible.filter((a) => !a.isRead).length;
    const pendingAcknowledgementCount = activeEligible.filter(
      (a) => a.requiresAcknowledgement && !a.isAcknowledged
    ).length;

    if (category && category !== 'ALL') {
      const catLower = String(category).toLowerCase();
      hydrated = hydrated.filter((a) => a.category.toLowerCase() === catLower);
    }
    if (priority && priority !== 'ALL') {
      const pUpper = String(priority).toUpperCase();
      hydrated = hydrated.filter((a) => a.priority === pUpper);
    }
    if (unreadOnly === 'true') {
      hydrated = hydrated.filter((a) => !a.isRead);
    }
    if (requiresAckOnly === 'true') {
      hydrated = hydrated.filter((a) => a.requiresAcknowledgement && !a.isAcknowledged);
    }
    if (search && typeof search === 'string' && search.trim()) {
      const q = search.trim().toLowerCase();
      hydrated = hydrated.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          (a.description || a.content).toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          String(a.publisherDesignation).toLowerCase().includes(q) ||
          (a.publisherName || a.authorName).toLowerCase().includes(q)
      );
    }

    // Sort: pinned first, then Urgent > Important > General, then newest publishedAt
    const priorityRank: Record<string, number> = { URGENT: 3, IMPORTANT: 2, GENERAL: 1 };
    hydrated.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      const pDiff = (priorityRank[b.priority] || 1) - (priorityRank[a.priority] || 1);
      if (pDiff !== 0) return pDiff;
      return (
        new Date(b.publishedAt || b.createdAt).getTime() -
        new Date(a.publishedAt || a.createdAt).getTime()
      );
    });

    const paged = paginateList(hydrated, page, limit);
    return res.json({
      success: true,
      data: paged.data,
      pagination: paged.pagination,
      summary: {
        totalActive: activeEligible.length,
        unreadCount,
        pendingAcknowledgementCount,
      },
    });
  });

  // =========================================================================
  // 5. ANALYTICS OVERVIEW (Authorized Publishers / Admins)
  // =========================================================================
  router.get('/analytics/overview', authenticate, (req: AuthenticatedRequest, res: Response) => {
    processScheduledAndExpiredAnnouncements(socketManager);
    const user = req.user!;
    const authority = getUserPublisherAuthority(user);
    if (!hasPermission(authority, 'announcement.view.analytics')) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You are not authorized to view announcement analytics.' },
      });
    }

    const instId = authority.institutionId;
    const canSeeAll =
      hasPermission(authority, 'announcement.manage.publishers') ||
      hasPermission(authority, 'announcement.edit.any') ||
      user.role === 'ADMIN' ||
      user.role === 'COLLEGE_ADMIN';

    const scoped = db.getAllAnnouncements().filter((a) => {
      if (normalizeInstitutionId(a.institutionId) !== instId) return false;
      if (canSeeAll) return true;
      return a.publisherId === user.id || a.status !== 'DRAFT';
    });

    const summary = {
      total: scoped.length,
      published: scoped.filter((a) => a.status === 'PUBLISHED').length,
      scheduled: scoped.filter((a) => a.status === 'SCHEDULED').length,
      drafts: scoped.filter((a) => a.status === 'DRAFT').length,
      expired: scoped.filter((a) => a.status === 'EXPIRED').length,
      cancelled: scoped.filter((a) => a.status === 'CANCELLED').length,
      archived: scoped.filter((a) => a.status === 'ARCHIVED').length,
    };

    const publishedWithStats = scoped
      .filter((a) => a.status === 'PUBLISHED' || a.status === 'EXPIRED')
      .map(hydrateSummaryStats);

    const avgReadPercentage =
      publishedWithStats.length > 0
        ? Math.round(
            publishedWithStats.reduce((sum, a) => sum + (a.stats?.readPercentage || 0), 0) /
              publishedWithStats.length
          )
        : 0;

    const ackNotices = publishedWithStats.filter((a) => a.requiresAcknowledgement);
    const avgAcknowledgementPercentage =
      ackNotices.length > 0
        ? Math.round(
            ackNotices.reduce((sum, a) => sum + (a.stats?.acknowledgementPercentage || 0), 0) /
              ackNotices.length
          )
        : 0;

    const recentAuditLogs = db.getAnnouncementAuditLogs({ institutionId: instId, limit: 25 });

    return res.json({
      success: true,
      data: {
        summary,
        avgReadPercentage,
        avgAcknowledgementPercentage,
        recentAuditLogs,
      },
    });
  });

  // =========================================================================
  // 6. LIST ANNOUNCEMENTS (Management Mode OR Backward-Compatible Feed)
  // =========================================================================
  router.get('/', authenticate, (req: AuthenticatedRequest, res: Response) => {
    processScheduledAndExpiredAnnouncements(socketManager);
    const user = req.user!;
    const instId = normalizeInstitutionId(user.institutionId);
    const {
      mode,
      category,
      priority,
      publisherId,
      status,
      department,
      fromDate,
      toDate,
      search,
      page,
      limit,
    } = req.query;

    // Management table mode for authorized publishers/admins
    if (mode === 'manage') {
      const authority = getUserPublisherAuthority(user);
      if (!authority.canAccessManagement) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'You do not have permission to access Announcement Management.',
          },
        });
      }

      const canManageAll =
        hasPermission(authority, 'announcement.manage.publishers') ||
        hasPermission(authority, 'announcement.edit.any') ||
        user.role === 'ADMIN' ||
        user.role === 'COLLEGE_ADMIN';

      let list = db.getAllAnnouncements().filter((a) => {
        if (normalizeInstitutionId(a.institutionId) !== instId) return false;
        // Drafts visible only to their authorized creators and admins
        if (a.status === 'DRAFT' && a.publisherId !== user.id && !canManageAll) {
          return false;
        }
        return true;
      });

      const summary = {
        total: list.length,
        published: list.filter((a) => a.status === 'PUBLISHED').length,
        scheduled: list.filter((a) => a.status === 'SCHEDULED').length,
        drafts: list.filter((a) => a.status === 'DRAFT').length,
        expired: list.filter((a) => a.status === 'EXPIRED').length,
        cancelled: list.filter((a) => a.status === 'CANCELLED').length,
        archived: list.filter((a) => a.status === 'ARCHIVED').length,
      };

      if (category && category !== 'ALL') {
        list = list.filter((a) => a.category.toLowerCase() === String(category).toLowerCase());
      }
      if (priority && priority !== 'ALL') {
        list = list.filter((a) => a.priority === String(priority).toUpperCase());
      }
      if (publisherId && publisherId !== 'ALL') {
        list = list.filter((a) => a.publisherId === String(publisherId));
      }
      if (status && status !== 'ALL') {
        list = list.filter((a) => a.status === String(status).toUpperCase());
      }
      if (department && department !== 'ALL') {
        const dLower = String(department).toLowerCase();
        list = list.filter(
          (a) =>
            (a.departmentIds || []).some((d) => d.toLowerCase().includes(dLower)) ||
            (a.department || '').toLowerCase().includes(dLower)
        );
      }
      if (fromDate && typeof fromDate === 'string') {
        const fromMs = new Date(fromDate).getTime();
        if (!Number.isNaN(fromMs)) {
          list = list.filter(
            (a) => new Date(a.publishedAt || a.publishAt || a.createdAt).getTime() >= fromMs
          );
        }
      }
      if (toDate && typeof toDate === 'string') {
        const toMs = new Date(toDate).getTime() + 86_399_999;
        if (!Number.isNaN(toMs)) {
          list = list.filter(
            (a) => new Date(a.publishedAt || a.publishAt || a.createdAt).getTime() <= toMs
          );
        }
      }
      if (search && typeof search === 'string' && search.trim()) {
        const q = search.trim().toLowerCase();
        list = list.filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            (a.description || a.content).toLowerCase().includes(q) ||
            String(a.publisherDesignation).toLowerCase().includes(q) ||
            (a.publisherName || a.authorName).toLowerCase().includes(q)
        );
      }

      list.sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

      const paged = paginateList(list, page, limit);
      const hydrated = paged.data.map(hydrateSummaryStats);

      return res.json({
        success: true,
        data: hydrated,
        pagination: paged.pagination,
        summary,
      });
    }

    // Default backward-compatible listing for existing Student/Professor/Institution Dashboards
    const isAdmin = user.role === 'ADMIN' || user.role === 'COLLEGE_ADMIN';
    let list = db.getAllAnnouncements().filter((a) => {
      if (normalizeInstitutionId(a.institutionId) !== instId) return false;
      if (isAdmin) {
        return a.status !== 'DRAFT' || a.publisherId === user.id;
      }
      return a.status === 'PUBLISHED' && isUserEligibleForAnnouncement(user, a);
    });

    list.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return (
        new Date(b.publishedAt || b.createdAt).getTime() -
        new Date(a.publishedAt || a.createdAt).getTime()
      );
    });

    const hydrated = list.map((a) => hydrateForUser(a, user.id));
    return res.json({ success: true, data: hydrated });
  });

  // =========================================================================
  // 7. CREATE ANNOUNCEMENT (Draft, Schedule, or Publish Immediately)
  // =========================================================================
  router.post(
    '/',
    authenticate,
    rateLimit(30, 60_000),
    (req: AuthenticatedRequest, res: Response) => {
      const user = req.user!;
      const authority = getUserPublisherAuthority(user);

      if (!hasPermission(authority, 'announcement.create')) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'You are not authorized to create official announcements.',
          },
        });
      }

      const rawTitle = sanitizeText(req.body.title, 200);
      const rawDescription = sanitizeText(req.body.description || req.body.content, 6000);
      if (!rawTitle || !rawDescription) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Title and description are required.' },
        });
      }

      const category = normalizeCategory(req.body.category);
      const priority = normalizePriority(req.body.priority);

      // Map legacy targetRole if targetAudience wasn't explicitly supplied
      let targetAudience: AnnouncementAudienceType = req.body.targetAudience;
      if (!targetAudience) {
        if (req.body.targetRole === 'FACULTY') targetAudience = 'ALL_FACULTY';
        else if (req.body.targetRole === 'ALL') targetAudience = 'ALL_STUDENTS_AND_FACULTY';
        else targetAudience = 'ALL_STUDENTS';
      }

      const departmentIds: string[] = Array.isArray(req.body.departmentIds)
        ? req.body.departmentIds.map((d: any) => sanitizeText(d, 120)).filter(Boolean)
        : req.body.department
        ? [sanitizeText(req.body.department, 120)]
        : [];

      const academicYears: number[] = Array.isArray(req.body.academicYears)
        ? req.body.academicYears
            .map((y: any) => parseInt(String(y), 10))
            .filter((n: number) => !Number.isNaN(n) && n >= 1 && n <= 5)
        : [];

      const programs: string[] = Array.isArray(req.body.programs)
        ? req.body.programs.map((p: any) => sanitizeText(p, 160)).filter(Boolean)
        : [];

      const studentGroupIds: string[] = Array.isArray(req.body.studentGroupIds)
        ? req.body.studentGroupIds.map((g: any) => sanitizeText(g, 80)).filter(Boolean)
        : [];

      // Enforce server-side scope & category authority (never trust client designation/permissions)
      const scopeCheck = validatePublisherScope(authority, {
        targetAudience,
        departmentIds,
        category,
      });
      if (!scopeCheck.allowed) {
        return res.status(403).json({
          success: false,
          error: { code: 'AUDIENCE_FORBIDDEN', message: scopeCheck.message || 'Audience not authorized.' },
        });
      }

      // Determine lifecycle mode: DRAFT | SCHEDULED | PUBLISHED
      const publishMode = String(req.body.publishMode || req.body.status || 'PUBLISHED').toUpperCase();
      let status: AnnouncementStatus = 'PUBLISHED';
      const nowIso = new Date().toISOString();
      let publishAt: string | undefined;
      let publishedAt: string | undefined;

      if (publishMode === 'DRAFT') {
        status = 'DRAFT';
      } else if (publishMode === 'SCHEDULED' || publishMode === 'SCHEDULE') {
        if (!hasPermission(authority, 'announcement.schedule')) {
          return res.status(403).json({
            success: false,
            error: { code: 'FORBIDDEN', message: 'You are not authorized to schedule announcements.' },
          });
        }
        publishAt = parseInstitutionalDate(req.body.publishAt);
        if (!publishAt) {
          return res.status(400).json({
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'A valid future publication date/time (Asia/Kolkata) is required for scheduling.',
            },
          });
        }
        status = new Date(publishAt).getTime() <= Date.now() ? 'PUBLISHED' : 'SCHEDULED';
        if (status === 'PUBLISHED') {
          publishedAt = nowIso;
        }
      } else {
        if (!hasPermission(authority, 'announcement.publish')) {
          return res.status(403).json({
            success: false,
            error: {
              code: 'FORBIDDEN',
              message: 'You have create-draft permission only and cannot publish directly.',
            },
          });
        }
        status = 'PUBLISHED';
        publishedAt = nowIso;
      }

      const expiresAt = parseInstitutionalDate(req.body.expiresAt);
      if (expiresAt) {
        const refTime = publishAt ? new Date(publishAt).getTime() : Date.now();
        if (new Date(expiresAt).getTime() <= refTime) {
          return res.status(400).json({
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Expiry date must be later than the publication time.',
            },
          });
        }
      }

      // Validate attachments array safely (re-verify magic bytes / URL schemes)
      const attachments: AnnouncementAttachment[] = validateAttachmentList(
        req.body.attachments,
        user.id,
        nowIso
      );

      const isPinned = Boolean(req.body.isPinned ?? req.body.pinned ?? false);
      const requiresAcknowledgement = Boolean(req.body.requiresAcknowledgement ?? false);

      // Authoritative designation strictly resolved on backend (prevents impersonation)
      const authoritativeDesignation = authority.designation || 'Authorized College Administrator';

      const announcement: Announcement = {
        id: `ann_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        institutionId: authority.institutionId,
        title: rawTitle,
        description: rawDescription,
        content: rawDescription,
        category,
        priority,
        publisherId: user.id,
        publisherName: user.name,
        publisherDesignation: authoritativeDesignation,
        targetAudience,
        targetRole: deriveLegacyTargetRole(targetAudience),
        departmentIds,
        academicYears,
        programs,
        studentGroupIds,
        attachments,
        status,
        publishAt,
        publishedAt,
        expiresAt,
        isPinned,
        requiresAcknowledgement,
        authorId: user.id,
        authorName: `${user.name} (${authoritativeDesignation})`,
        authorRole: user.role,
        authorAvatar: user.avatar,
        department: departmentIds[0] || user.department,
        pinned: isPinned,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const created = db.createAnnouncement(announcement);

      logAnnouncementAudit({
        announcementId: created.id,
        actor: user,
        action:
          status === 'DRAFT' ? 'CREATED_DRAFT' : status === 'SCHEDULED' ? 'SCHEDULED' : 'PUBLISHED',
        newValues: {
          title: created.title,
          category: created.category,
          priority: created.priority,
          status: created.status,
          targetAudience: created.targetAudience,
          departmentIds: created.departmentIds,
          publishAt: created.publishAt,
          requiresAcknowledgement: created.requiresAcknowledgement,
        },
      });

      let notificationsQueued = 0;
      if (status === 'PUBLISHED') {
        const dispatch = dispatchAnnouncementNotificationsBatched(created, socketManager);
        notificationsQueued = dispatch.queuedCount;
      }

      return res.status(201).json({
        success: true,
        data: hydrateSummaryStats(created),
        notificationsQueued,
      });
    }
  );

  // =========================================================================
  // 8. SINGLE ANNOUNCEMENT DETAIL
  // =========================================================================
  router.get('/:id', authenticate, (req: AuthenticatedRequest, res: Response) => {
    processScheduledAndExpiredAnnouncements(socketManager);
    const user = req.user!;
    const instId = normalizeInstitutionId(user.institutionId);
    const ann = db.getAnnouncementById(req.params.id);

    if (!ann) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Announcement not found.' },
      });
    }

    if (normalizeInstitutionId(ann.institutionId) !== instId) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'CROSS_INSTITUTION_DENIED',
          message: 'You are not authorized to view announcements from another institution.',
        },
      });
    }

    const authority = getUserPublisherAuthority(user);
    const isCreatorOrManager =
      ann.publisherId === user.id ||
      authority.canAccessManagement ||
      user.role === 'ADMIN' ||
      user.role === 'COLLEGE_ADMIN';

    if (ann.status === 'DRAFT' || ann.status === 'SCHEDULED') {
      if (
        ann.publisherId !== user.id &&
        !hasPermission(authority, 'announcement.edit.any') &&
        !hasPermission(authority, 'announcement.manage.publishers') &&
        user.role !== 'ADMIN' &&
        user.role !== 'COLLEGE_ADMIN'
      ) {
        return res.status(403).json({
          success: false,
          error: { code: 'FORBIDDEN', message: 'This announcement is not published yet.' },
        });
      }
    } else if (!isCreatorOrManager && !isUserEligibleForAnnouncement(user, ann)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'AUDIENCE_DENIED',
          message: 'You are not in the target audience for this announcement.',
        },
      });
    }

    const hydrated = hydrateForUser(ann, user.id);
    const result = hasPermission(authority, 'announcement.view.analytics')
      ? hydrateSummaryStats(hydrated)
      : hydrated;

    return res.json({ success: true, data: result });
  });

  // =========================================================================
  // 9. EDIT ANNOUNCEMENT (With Audit Trail & Published-Edit Safeguard)
  // =========================================================================
  router.patch(
    '/:id',
    authenticate,
    rateLimit(30, 60_000),
    (req: AuthenticatedRequest, res: Response) => {
      const user = req.user!;
      const authority = getUserPublisherAuthority(user);
      const existing = db.getAnnouncementById(req.params.id);

      if (!existing) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Announcement not found.' },
        });
      }

      if (normalizeInstitutionId(existing.institutionId) !== authority.institutionId) {
        return res.status(403).json({
          success: false,
          error: { code: 'CROSS_INSTITUTION_DENIED', message: 'Cross-institution edits are forbidden.' },
        });
      }

      const canEditAny = hasPermission(authority, 'announcement.edit.any');
      const canEditOwn = hasPermission(authority, 'announcement.edit.own') && existing.publisherId === user.id;
      if (!canEditAny && !canEditOwn) {
        return res.status(403).json({
          success: false,
          error: { code: 'FORBIDDEN', message: 'You are not authorized to edit this announcement.' },
        });
      }

      if (existing.status === 'CANCELLED' || existing.status === 'ARCHIVED') {
        return res.status(400).json({
          success: false,
          error: {
            code: 'IMMUTABLE_STATE',
            message: `Cannot edit an announcement that is already ${existing.status}.`,
          },
        });
      }

      const editReason = sanitizeText(req.body.editReason || req.body.reason, 400);
      if (
        existing.status === 'PUBLISHED' &&
        (existing.priority === 'URGENT' || existing.priority === 'IMPORTANT') &&
        !editReason
      ) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'REASON_REQUIRED',
            message: 'An audit reason is required when editing a published Urgent or Important notice.',
          },
        });
      }

      const nextTitle = req.body.title !== undefined ? sanitizeText(req.body.title, 200) : existing.title;
      const nextDesc =
        req.body.description !== undefined || req.body.content !== undefined
          ? sanitizeText(req.body.description ?? req.body.content, 6000)
          : existing.description;
      const nextCategory =
        req.body.category !== undefined ? normalizeCategory(req.body.category) : existing.category;
      const nextPriority =
        req.body.priority !== undefined ? normalizePriority(req.body.priority) : existing.priority;
      const nextAudience: AnnouncementAudienceType = req.body.targetAudience || existing.targetAudience;
      const nextDepts: string[] = Array.isArray(req.body.departmentIds)
        ? req.body.departmentIds.map((d: any) => sanitizeText(d, 120)).filter(Boolean)
        : existing.departmentIds;
      const nextYears: number[] = Array.isArray(req.body.academicYears)
        ? req.body.academicYears
            .map((y: any) => parseInt(String(y), 10))
            .filter((n: number) => !Number.isNaN(n))
        : existing.academicYears;
      const nextPrograms: string[] = Array.isArray(req.body.programs)
        ? req.body.programs.map((p: any) => sanitizeText(p, 160)).filter(Boolean)
        : existing.programs;
      const nextGroups: string[] = Array.isArray(req.body.studentGroupIds)
        ? req.body.studentGroupIds.map((g: any) => sanitizeText(g, 80)).filter(Boolean)
        : existing.studentGroupIds || [];

      const scopeCheck = validatePublisherScope(authority, {
        targetAudience: nextAudience,
        departmentIds: nextDepts,
        category: nextCategory as OfficialAnnouncementCategory,
      });
      if (!scopeCheck.allowed) {
        return res.status(403).json({
          success: false,
          error: { code: 'AUDIENCE_FORBIDDEN', message: scopeCheck.message || 'Audience not authorized.' },
        });
      }

      const nextPublishAt =
        req.body.publishAt !== undefined ? parseInstitutionalDate(req.body.publishAt) : existing.publishAt;
      const nextExpiresAt =
        req.body.expiresAt !== undefined
          ? req.body.expiresAt
            ? parseInstitutionalDate(req.body.expiresAt)
            : undefined
          : existing.expiresAt;

      const nextPinned =
        req.body.isPinned !== undefined || req.body.pinned !== undefined
          ? Boolean(req.body.isPinned ?? req.body.pinned)
          : existing.isPinned;

      const nextReqAck =
        req.body.requiresAcknowledgement !== undefined
          ? Boolean(req.body.requiresAcknowledgement)
          : existing.requiresAcknowledgement;

      const nextAttachments = Array.isArray(req.body.attachments)
        ? validateAttachmentList(req.body.attachments, user.id, new Date().toISOString())
        : existing.attachments;

      const prevSnapshot = {
        title: existing.title,
        description: existing.description,
        category: existing.category,
        priority: existing.priority,
        targetAudience: existing.targetAudience,
        departmentIds: existing.departmentIds,
        isPinned: existing.isPinned,
        requiresAcknowledgement: existing.requiresAcknowledgement,
      };

      const updated = db.updateAnnouncement(existing.id, {
        title: nextTitle,
        description: nextDesc,
        content: nextDesc,
        category: nextCategory,
        priority: nextPriority,
        targetAudience: nextAudience,
        targetRole: deriveLegacyTargetRole(nextAudience),
        departmentIds: nextDepts,
        academicYears: nextYears,
        programs: nextPrograms,
        studentGroupIds: nextGroups,
        department: nextDepts[0] || existing.department,
        publishAt: nextPublishAt,
        expiresAt: nextExpiresAt,
        isPinned: nextPinned,
        pinned: nextPinned,
        requiresAcknowledgement: nextReqAck,
        attachments: nextAttachments,
      });

      if (updated) {
        logAnnouncementAudit({
          announcementId: updated.id,
          actor: user,
          action: 'UPDATED',
          reason: editReason || undefined,
          previousValues: prevSnapshot,
          newValues: {
            title: updated.title,
            description: updated.description,
            category: updated.category,
            priority: updated.priority,
            targetAudience: updated.targetAudience,
            departmentIds: updated.departmentIds,
            isPinned: updated.isPinned,
            requiresAcknowledgement: updated.requiresAcknowledgement,
          },
        });
      }

      return res.json({ success: true, data: updated ? hydrateSummaryStats(updated) : null });
    }
  );

  // =========================================================================
  // 10. PUBLISH / CANCEL / ARCHIVE / PIN / DELETE LIFECYCLE ACTIONS
  // =========================================================================
  router.post('/:id/publish', authenticate, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const authority = getUserPublisherAuthority(user);
    const existing = db.getAnnouncementById(req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Announcement not found.' },
      });
    }
    if (normalizeInstitutionId(existing.institutionId) !== authority.institutionId) {
      return res.status(403).json({
        success: false,
        error: { code: 'CROSS_INSTITUTION_DENIED', message: 'Cross-institution action denied.' },
      });
    }
    if (!hasPermission(authority, 'announcement.publish')) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You are not authorized to publish announcements.' },
      });
    }
    if (
      existing.publisherId !== user.id &&
      !hasPermission(authority, 'announcement.edit.any') &&
      !hasPermission(authority, 'announcement.manage.publishers')
    ) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You can only publish your own drafts.' },
      });
    }
    if (existing.status !== 'DRAFT' && existing.status !== 'SCHEDULED') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_STATE', message: `Cannot publish an announcement in ${existing.status} state.` },
      });
    }

    const nowIso = new Date().toISOString();
    const updated = db.updateAnnouncement(existing.id, {
      status: 'PUBLISHED',
      publishedAt: nowIso,
    })!;

    logAnnouncementAudit({
      announcementId: updated.id,
      actor: user,
      action: 'PUBLISHED',
      previousValues: { status: existing.status },
      newValues: { status: 'PUBLISHED', publishedAt: nowIso },
    });

    const dispatch = dispatchAnnouncementNotificationsBatched(updated, socketManager);
    return res.json({
      success: true,
      data: hydrateSummaryStats(updated),
      notificationsQueued: dispatch.queuedCount,
    });
  });

  router.post('/:id/cancel', authenticate, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const authority = getUserPublisherAuthority(user);
    const existing = db.getAnnouncementById(req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Announcement not found.' },
      });
    }
    if (normalizeInstitutionId(existing.institutionId) !== authority.institutionId) {
      return res.status(403).json({
        success: false,
        error: { code: 'CROSS_INSTITUTION_DENIED', message: 'Cross-institution action denied.' },
      });
    }

    const canCancel =
      hasPermission(authority, 'announcement.cancel') &&
      (existing.publisherId === user.id ||
        hasPermission(authority, 'announcement.edit.any') ||
        hasPermission(authority, 'announcement.manage.publishers'));

    if (!canCancel) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You are not authorized to cancel this announcement.' },
      });
    }

    if (existing.status === 'CANCELLED' || existing.status === 'ARCHIVED') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_STATE', message: `Announcement is already ${existing.status}.` },
      });
    }

    const reason = sanitizeText(req.body.reason, 400);
    if (
      existing.status === 'PUBLISHED' &&
      (existing.priority === 'URGENT' || existing.priority === 'IMPORTANT') &&
      !reason
    ) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'REASON_REQUIRED',
          message: 'Please provide a cancellation reason for published Urgent or Important notices.',
        },
      });
    }

    const nowIso = new Date().toISOString();
    const updated = db.updateAnnouncement(existing.id, {
      status: 'CANCELLED',
      cancelledAt: nowIso,
      cancellationReason: reason || 'Cancelled by authorized official',
      isPinned: false,
      pinned: false,
    })!;

    logAnnouncementAudit({
      announcementId: updated.id,
      actor: user,
      action: 'CANCELLED',
      reason: reason || undefined,
      previousValues: { status: existing.status },
      newValues: { status: 'CANCELLED', cancelledAt: nowIso },
    });

    // Notify targeted recipients live so their UI displays the Cancelled badge
    if (existing.status === 'PUBLISHED' && socketManager) {
      resolveTargetUsers(updated).forEach((recipient) => {
        socketManager.sendToUser(recipient.id, 'announcement:updated', updated);
      });
    }

    return res.json({ success: true, data: hydrateSummaryStats(updated) });
  });

  router.post('/:id/archive', authenticate, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const authority = getUserPublisherAuthority(user);
    const existing = db.getAnnouncementById(req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Announcement not found.' },
      });
    }
    if (normalizeInstitutionId(existing.institutionId) !== authority.institutionId) {
      return res.status(403).json({
        success: false,
        error: { code: 'CROSS_INSTITUTION_DENIED', message: 'Cross-institution action denied.' },
      });
    }

    const canArchive =
      hasPermission(authority, 'announcement.cancel') ||
      hasPermission(authority, 'announcement.edit.any') ||
      (hasPermission(authority, 'announcement.edit.own') && existing.publisherId === user.id);

    if (!canArchive) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You are not authorized to archive this announcement.' },
      });
    }

    const nowIso = new Date().toISOString();
    const updated = db.updateAnnouncement(existing.id, {
      status: 'ARCHIVED',
      archivedAt: nowIso,
      isPinned: false,
      pinned: false,
    })!;

    logAnnouncementAudit({
      announcementId: updated.id,
      actor: user,
      action: 'ARCHIVED',
      previousValues: { status: existing.status },
      newValues: { status: 'ARCHIVED', archivedAt: nowIso },
    });

    return res.json({ success: true, data: hydrateSummaryStats(updated) });
  });

  router.patch('/:id/pin', authenticate, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const authority = getUserPublisherAuthority(user);
    const existing = db.getAnnouncementById(req.params.id);

    if (!existing || normalizeInstitutionId(existing.institutionId) !== authority.institutionId) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Announcement not found.' },
      });
    }

    const canPin =
      hasPermission(authority, 'announcement.edit.any') ||
      (hasPermission(authority, 'announcement.edit.own') && existing.publisherId === user.id);
    if (!canPin) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Not authorized to pin/unpin this announcement.' },
      });
    }

    const nextPinned = req.body.pinned !== undefined ? Boolean(req.body.pinned) : !existing.isPinned;
    const updated = db.updateAnnouncement(existing.id, { isPinned: nextPinned, pinned: nextPinned })!;

    logAnnouncementAudit({
      announcementId: updated.id,
      actor: user,
      action: 'PIN_TOGGLED',
      previousValues: { isPinned: existing.isPinned },
      newValues: { isPinned: nextPinned },
    });

    return res.json({ success: true, data: updated });
  });

  router.delete('/:id', authenticate, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const authority = getUserPublisherAuthority(user);
    const existing = db.getAnnouncementById(req.params.id);

    if (!existing || normalizeInstitutionId(existing.institutionId) !== authority.institutionId) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Announcement not found.' },
      });
    }

    const canDelete =
      hasPermission(authority, 'announcement.delete') ||
      (existing.status === 'DRAFT' && existing.publisherId === user.id);

    if (!canDelete) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You are not authorized to delete this announcement.' },
      });
    }

    // Prefer cancellation/archiving over deleting published institutional records
    if (existing.status === 'PUBLISHED' && req.query.force !== 'true') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'PREFER_CANCEL_OR_ARCHIVE',
          message: 'Published official records should be cancelled or archived to preserve institutional audit trails.',
        },
      });
    }

    db.deleteAnnouncement(existing.id);
    logAnnouncementAudit({
      announcementId: existing.id,
      actor: user,
      action: 'DELETED',
      previousValues: { title: existing.title, status: existing.status },
    });

    return res.json({ success: true, message: 'Announcement removed.' });
  });

  // =========================================================================
  // 11. READ TRACKING & MANDATORY ACKNOWLEDGEMENT
  // =========================================================================
  router.post('/:id/read', authenticate, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const instId = normalizeInstitutionId(user.institutionId);
    const ann = db.getAnnouncementById(req.params.id);

    if (!ann || normalizeInstitutionId(ann.institutionId) !== instId) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Announcement not found.' },
      });
    }

    const authority = getUserPublisherAuthority(user);
    if (!isUserEligibleForAnnouncement(user, ann) && !authority.canAccessManagement) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Not eligible to access this announcement.' },
      });
    }

    // Strictly records read ONLY — never automatically acknowledges
    const { record, created } = db.recordAnnouncementRead(ann.id, user.id, instId);
    return res.json({
      success: true,
      data: record,
      alreadyRead: !created,
    });
  });

  router.post('/:id/acknowledge', authenticate, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const instId = normalizeInstitutionId(user.institutionId);
    const ann = db.getAnnouncementById(req.params.id);

    if (!ann || normalizeInstitutionId(ann.institutionId) !== instId) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Announcement not found.' },
      });
    }

    if (ann.status !== 'PUBLISHED') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_STATE',
          message: 'Only active published announcements can be acknowledged.',
        },
      });
    }

    if (!isUserEligibleForAnnouncement(user, ann)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You are not in the target audience for this notice.' },
      });
    }

    // Ensure read record also exists, and enforce unique acknowledgement
    db.recordAnnouncementRead(ann.id, user.id, instId);
    const { record, created } = db.recordAnnouncementAcknowledgement(ann.id, user.id, instId);

    return res.json({
      success: true,
      data: record,
      alreadyAcknowledged: !created,
      message: created
        ? 'Acknowledgement recorded successfully.'
        : 'You have already acknowledged this notice.',
    });
  });

  // =========================================================================
  // 12. PER-ANNOUNCEMENT ANALYTICS (Authorized Publishers & Admins Only)
  // =========================================================================
  router.get('/:id/analytics', authenticate, (req: AuthenticatedRequest, res: Response) => {
    processScheduledAndExpiredAnnouncements(socketManager);
    const user = req.user!;
    const authority = getUserPublisherAuthority(user);
    const ann = db.getAnnouncementById(req.params.id);

    if (!ann) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Announcement not found.' },
      });
    }

    if (normalizeInstitutionId(ann.institutionId) !== authority.institutionId) {
      return res.status(403).json({
        success: false,
        error: { code: 'CROSS_INSTITUTION_DENIED', message: 'Cross-institution analytics denied.' },
      });
    }

    const canView =
      hasPermission(authority, 'announcement.view.analytics') &&
      (ann.publisherId === user.id ||
        hasPermission(authority, 'announcement.edit.any') ||
        hasPermission(authority, 'announcement.manage.publishers') ||
        user.role === 'ADMIN' ||
        user.role === 'COLLEGE_ADMIN');

    if (!canView) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'You are not authorized to view analytics for this announcement.',
        },
      });
    }

    const analytics = computeAnnouncementAnalytics(ann);
    return res.json({ success: true, data: analytics });
  });

  return router;
}
