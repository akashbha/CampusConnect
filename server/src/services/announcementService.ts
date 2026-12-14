import { db } from '../db/store';
import { SocketManager } from '../sockets/socketHandler';
import {
  Announcement,
  AnnouncementAudienceType,
  AnnouncementAuditAction,
  AnnouncementCategory,
  AnnouncementPermission,
  AnnouncementPriority,
  Notification,
  OfficialAnnouncementCategory,
  OfficialDesignation,
  PublisherPermissionRecord,
  TargetRole,
  User,
} from '../../../src/shared/types';

export const INSTITUTION_TIMEZONE = 'Asia/Kolkata';

export const OFFICIAL_DESIGNATIONS: OfficialDesignation[] = [
  'Principal',
  'Dean Academics',
  'Dean Student Affairs',
  'Dean Research',
  'Registrar',
  'Examination Controller',
  'HOD',
  'Authorized College Administrator',
];

export const OFFICIAL_CATEGORIES: OfficialAnnouncementCategory[] = [
  'Holiday',
  'Academic Notice',
  'Examination',
  'Student Affairs',
  'Administrative Notice',
  'Events',
  'Research & Innovation',
  'Placement & Career',
  'Emergency',
  'General Notice',
];

export const ALL_ANNOUNCEMENT_PERMISSIONS: AnnouncementPermission[] = [
  'announcement.create',
  'announcement.publish',
  'announcement.edit.own',
  'announcement.edit.any',
  'announcement.delete',
  'announcement.cancel',
  'announcement.schedule',
  'announcement.publish.institution',
  'announcement.publish.department',
  'announcement.view.analytics',
  'announcement.manage.publishers',
];

export const STUDENT_GROUPS = [
  { id: 'grp_ug', label: 'Undergraduate (UG / B.E.) Students' },
  { id: 'grp_pg', label: 'Postgraduate (PG / M.Tech & MCA) Students' },
  { id: 'grp_final_year', label: 'Final Year Cohort (Placement & Project Batch)' },
  { id: 'grp_first_year', label: 'First Year / Freshers Cohort' },
  { id: 'grp_verified', label: 'USN-Verified Students' },
];

export const DEFAULT_DESIGNATION_PERMISSIONS: Record<
  OfficialDesignation,
  {
    permissions: AnnouncementPermission[];
    allowedCategories?: OfficialAnnouncementCategory[];
  }
> = {
  Principal: {
    permissions: [...ALL_ANNOUNCEMENT_PERMISSIONS],
  },
  'Authorized College Administrator': {
    permissions: [...ALL_ANNOUNCEMENT_PERMISSIONS],
  },
  'Dean Academics': {
    permissions: [
      'announcement.create',
      'announcement.publish',
      'announcement.edit.own',
      'announcement.cancel',
      'announcement.schedule',
      'announcement.publish.institution',
      'announcement.publish.department',
      'announcement.view.analytics',
    ],
    allowedCategories: ['Academic Notice', 'Examination', 'Holiday', 'Events', 'General Notice'],
  },
  'Dean Student Affairs': {
    permissions: [
      'announcement.create',
      'announcement.publish',
      'announcement.edit.own',
      'announcement.cancel',
      'announcement.schedule',
      'announcement.publish.institution',
      'announcement.publish.department',
      'announcement.view.analytics',
    ],
    allowedCategories: ['Student Affairs', 'Events', 'Placement & Career', 'General Notice', 'Emergency'],
  },
  'Dean Research': {
    permissions: [
      'announcement.create',
      'announcement.publish',
      'announcement.edit.own',
      'announcement.cancel',
      'announcement.schedule',
      'announcement.publish.institution',
      'announcement.publish.department',
      'announcement.view.analytics',
    ],
    allowedCategories: ['Research & Innovation', 'Academic Notice', 'Events', 'General Notice'],
  },
  Registrar: {
    permissions: [
      'announcement.create',
      'announcement.publish',
      'announcement.edit.own',
      'announcement.cancel',
      'announcement.schedule',
      'announcement.publish.institution',
      'announcement.publish.department',
      'announcement.view.analytics',
    ],
  },
  'Examination Controller': {
    permissions: [
      'announcement.create',
      'announcement.publish',
      'announcement.edit.own',
      'announcement.cancel',
      'announcement.schedule',
      'announcement.publish.institution',
      'announcement.publish.department',
      'announcement.view.analytics',
    ],
    allowedCategories: ['Examination', 'Academic Notice', 'Emergency'],
  },
  HOD: {
    permissions: [
      'announcement.create',
      'announcement.publish',
      'announcement.edit.own',
      'announcement.cancel',
      'announcement.schedule',
      'announcement.publish.department',
      'announcement.view.analytics',
    ],
  },
};

/**
 * Normalizes legacy RVCE aliases ('inst_apex', 'inst_rvce_1', 'inst_rvce') to 'inst_rvce'
 * while preserving strict isolation for any distinct external institutionId.
 */
export function normalizeInstitutionId(institutionId?: string): string {
  const val = (institutionId || '').trim();
  if (!val || val === 'inst_apex' || val === 'inst_rvce_1' || val === 'inst_rvce') {
    return 'inst_rvce';
  }
  return val;
}

export function sanitizeText(input: unknown, maxLength = 5000): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLength);
}

export function normalizeCategory(raw?: string): OfficialAnnouncementCategory {
  const legacyMap: Record<string, OfficialAnnouncementCategory> = {
    CIRCULAR: 'Administrative Notice',
    ACADEMIC: 'Academic Notice',
    RESEARCH: 'Research & Innovation',
    EVENT: 'Events',
    GENERAL: 'General Notice',
  };
  if (!raw) return 'General Notice';
  if (legacyMap[raw.toUpperCase()]) return legacyMap[raw.toUpperCase()];
  const match = OFFICIAL_CATEGORIES.find((c) => c.toLowerCase() === raw.trim().toLowerCase());
  return match || 'General Notice';
}

export function normalizePriority(raw?: string): AnnouncementPriority {
  const upper = (raw || 'GENERAL').toUpperCase();
  if (upper === 'URGENT' || upper === 'IMPORTANT' || upper === 'GENERAL') {
    return upper;
  }
  return 'GENERAL';
}

export function deriveLegacyTargetRole(audience: AnnouncementAudienceType): TargetRole {
  if (audience === 'ALL_FACULTY') return 'FACULTY';
  if (audience === 'ALL_STUDENTS_AND_FACULTY') return 'ALL';
  return 'STUDENT';
}

/**
 * Parses an incoming date string. If no timezone offset is present (e.g. datetime-local "2026-11-20T09:00"),
 * interprets it in Asia/Kolkata (+05:30).
 */
export function parseInstitutionalDate(value?: string): string | undefined {
  if (!value || typeof value !== 'string' || !value.trim()) return undefined;
  const trimmed = value.trim();
  const hasZone = /([zZ]|[+-]\d{2}:\d{2})$/.test(trimmed);
  const isoCandidate = hasZone ? trimmed : `${trimmed}${trimmed.length === 16 ? ':00' : ''}+05:30`;
  const parsed = new Date(isoCandidate);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

export interface ResolvedPublisherAuthority {
  canAccessManagement: boolean;
  isActive: boolean;
  recordId?: string;
  designation?: OfficialDesignation;
  permissions: AnnouncementPermission[];
  allowedDepartments: string[];
  allowedCategories?: OfficialAnnouncementCategory[];
  institutionId: string;
}

/**
 * Resolves publisher authority strictly from backend authenticated records.
 * Never trusts designation or permissions sent from the client.
 */
export function getUserPublisherAuthority(user: User): ResolvedPublisherAuthority {
  const instId = normalizeInstitutionId(user.institutionId);

  // Students can never publish official announcements
  if (user.role === 'STUDENT') {
    return {
      canAccessManagement: false,
      isActive: false,
      permissions: [],
      allowedDepartments: [],
      institutionId: instId,
    };
  }

  const record = db.getAnnouncementPublisherByUserId(user.id, instId);
  if (record) {
    if (!record.isActive) {
      return {
        canAccessManagement: false,
        isActive: false,
        recordId: record.id,
        designation: record.designation,
        permissions: [],
        allowedDepartments: [],
        institutionId: instId,
      };
    }
    return {
      canAccessManagement: record.permissions.length > 0,
      isActive: true,
      recordId: record.id,
      designation: record.designation,
      permissions: record.permissions,
      allowedDepartments: record.allowedDepartments || [],
      allowedCategories: record.allowedCategories,
      institutionId: instId,
    };
  }

  // Fallback for new COLLEGE_ADMIN / ADMIN accounts without an explicit revoked record
  if (user.role === 'ADMIN' || user.role === 'COLLEGE_ADMIN') {
    return {
      canAccessManagement: true,
      isActive: true,
      designation: user.designation?.toLowerCase().includes('principal')
        ? 'Principal'
        : 'Authorized College Administrator',
      permissions: [...ALL_ANNOUNCEMENT_PERMISSIONS],
      allowedDepartments: [],
      institutionId: instId,
    };
  }

  // Unauthorized faculty without an active PublisherPermissionRecord
  return {
    canAccessManagement: false,
    isActive: false,
    permissions: [],
    allowedDepartments: [],
    institutionId: instId,
  };
}

export function hasPermission(
  authority: ResolvedPublisherAuthority,
  perm: AnnouncementPermission
): boolean {
  return authority.isActive && authority.permissions.includes(perm);
}

/**
 * Matches a user's department or departmentId against a list of target department tokens
 * (supports dept_mca, MCA, Master of Computer Applications, Computer Science, CSE, etc.).
 */
export function matchesDepartmentFilter(user: User, departmentFilters: string[]): boolean {
  if (!departmentFilters || departmentFilters.length === 0) return true;
  const userDeptLower = (user.department || '').toLowerCase();
  const userDeptIdLower = (user.departmentId || '').toLowerCase();
  const userProgramLower = (user.program || '').toLowerCase();

  const deptAliases: Record<string, string[]> = {
    dept_cse: ['cse', 'computer science'],
    dept_ise: ['ise', 'information science'],
    dept_aiml: ['aiml', 'ai&ml', 'ai & machine learning', 'artificial intelligence'],
    dept_aids: ['aids', 'ai&ds', 'data science'],
    dept_ece: ['ece', 'electronics and communication'],
    dept_eee: ['eee', 'electrical'],
    dept_me: ['me', 'mechanical'],
    dept_cv: ['cv', 'civil'],
    dept_iem: ['iem', 'industrial engineering'],
    dept_che: ['ch', 'che', 'chemical'],
    dept_bt: ['bt', 'biotechnology'],
    dept_as: ['as', 'aerospace'],
    dept_ete: ['ete', 'telecommunication'],
    dept_eie: ['eie', 'instrumentation'],
    dept_mca: ['mca', 'master of computer applications'],
    dept_des: ['des', 'design'],
  };

  return departmentFilters.some((filter) => {
    const f = filter.trim().toLowerCase();
    if (!f) return false;
    if (userDeptIdLower === f || userDeptLower === f) return true;
    if (userDeptLower.includes(f) || f.includes(userDeptLower)) return true;
    if (userProgramLower && (userProgramLower.includes(f) || f.includes(userProgramLower))) return true;

    const aliases = deptAliases[f];
    if (aliases) {
      return aliases.some((a) => userDeptLower.includes(a) || userDeptIdLower.includes(a) || userProgramLower.includes(a));
    }
    // Reverse lookup if filter is a full name like "Master of Computer Applications (MCA)"
    for (const [deptKey, aliasList] of Object.entries(deptAliases)) {
      if (aliasList.some((a) => f.includes(a))) {
        if (userDeptIdLower === deptKey || aliasList.some((a) => userDeptLower.includes(a) || userProgramLower.includes(a))) {
          return true;
        }
      }
    }
    return false;
  });
}

function matchesStudentGroup(user: User, groupIds: string[]): boolean {
  if (!groupIds || groupIds.length === 0) return true;
  if (user.role !== 'STUDENT') return false;
  return groupIds.some((g) => {
    switch (g) {
      case 'grp_ug':
        return user.degreeLevel === 'UG' || (!user.degreeLevel && !(user.department || '').toLowerCase().includes('mca'));
      case 'grp_pg':
        return user.degreeLevel === 'PG' || (user.department || '').toLowerCase().includes('mca') || (user.program || '').toLowerCase().includes('m.tech');
      case 'grp_final_year':
        return (user.degreeLevel === 'PG' ? Number(user.year) >= 2 : Number(user.year) >= 4);
      case 'grp_first_year':
        return Number(user.year) === 1;
      case 'grp_verified':
        return Boolean(user.verified);
      default:
        return false;
    }
  });
}

/**
 * Authorizes whether the given publisher is allowed to target the requested audience & category.
 */
export function validatePublisherScope(
  authority: ResolvedPublisherAuthority,
  input: {
    targetAudience: AnnouncementAudienceType;
    departmentIds: string[];
    category: OfficialAnnouncementCategory;
  }
): { allowed: boolean; message?: string } {
  if (!authority.isActive) {
    return { allowed: false, message: 'You do not have active official announcement publishing permissions.' };
  }

  // Category restriction check (e.g., Examination Controller / Dean scopes)
  if (
    authority.allowedCategories &&
    authority.allowedCategories.length > 0 &&
    !authority.allowedCategories.includes(input.category)
  ) {
    return {
      allowed: false,
      message: `${authority.designation} authority is restricted to categories: ${authority.allowedCategories.join(', ')}.`,
    };
  }

  const canInstitution = hasPermission(authority, 'announcement.publish.institution');
  const canDepartment = hasPermission(authority, 'announcement.publish.department');

  if (!canInstitution && !canDepartment) {
    return {
      allowed: false,
      message: 'Your publisher profile lacks both institution-wide and department-level publishing scope.',
    };
  }

  if (!canInstitution) {
    // Department-only publisher (e.g. HOD)
    if (
      input.targetAudience === 'ALL_STUDENTS' ||
      input.targetAudience === 'ALL_FACULTY' ||
      input.targetAudience === 'ALL_STUDENTS_AND_FACULTY'
    ) {
      return {
        allowed: false,
        message: 'Your authority only permits department-scoped announcements, not institution-wide broadcasts.',
      };
    }
    if (!input.departmentIds || input.departmentIds.length === 0) {
      return {
        allowed: false,
        message: 'Department-level publishers must select at least one authorized department.',
      };
    }
    if (authority.allowedDepartments.length > 0) {
      const allowedLower = authority.allowedDepartments.map((d) => d.toLowerCase());
      const unauthorized = input.departmentIds.find((dept) => {
        const dl = dept.toLowerCase();
        return !allowedLower.some((a) => a === dl || a.includes(dl) || dl.includes(a));
      });
      if (unauthorized) {
        return {
          allowed: false,
          message: `You are not authorized to publish announcements for department "${unauthorized}".`,
        };
      }
    }
  }

  return { allowed: true };
}

/**
 * Checks if a single user is in the eligible target audience of an announcement.
 */
export function isUserEligibleForAnnouncement(user: User, announcement: Announcement): boolean {
  if (user.status !== 'ACTIVE') return false;
  if (normalizeInstitutionId(user.institutionId) !== normalizeInstitutionId(announcement.institutionId)) {
    return false;
  }

  const isStudent = user.role === 'STUDENT';
  const isFaculty = user.role === 'FACULTY' || user.role === 'PROFESSOR';
  const isAdmin = user.role === 'ADMIN' || user.role === 'COLLEGE_ADMIN';

  // Audience role filter
  switch (announcement.targetAudience) {
    case 'ALL_STUDENTS':
      if (!isStudent) return false;
      break;
    case 'ALL_FACULTY':
      if (!isFaculty && !isAdmin) return false;
      break;
    case 'ALL_STUDENTS_AND_FACULTY':
      if (!isStudent && !isFaculty && !isAdmin) return false;
      break;
    case 'SPECIFIC_DEPARTMENT':
      if (!isStudent && !isFaculty) return false;
      if (!matchesDepartmentFilter(user, announcement.departmentIds || [])) return false;
      break;
    case 'SPECIFIC_ACADEMIC_YEAR':
      if (!isStudent) return false;
      if (
        announcement.academicYears &&
        announcement.academicYears.length > 0 &&
        !announcement.academicYears.includes(Number(user.year))
      ) {
        return false;
      }
      break;
    case 'SPECIFIC_PROGRAM':
      if (!isStudent) return false;
      if (announcement.programs && announcement.programs.length > 0) {
        const userProg = (user.program || user.department || '').toLowerCase();
        const progHit = announcement.programs.some(
          (p) => userProg.includes(p.toLowerCase()) || p.toLowerCase().includes(userProg)
        );
        if (!progHit) return false;
      }
      break;
    case 'SELECTED_STUDENT_GROUPS':
      if (!matchesStudentGroup(user, announcement.studentGroupIds || [])) return false;
      break;
    default:
      break;
  }

  // Combined filters (e.g., Specific Department + Academic Year + Program)
  if (
    announcement.targetAudience !== 'SPECIFIC_DEPARTMENT' &&
    announcement.departmentIds &&
    announcement.departmentIds.length > 0
  ) {
    if (!matchesDepartmentFilter(user, announcement.departmentIds)) return false;
  }

  if (
    announcement.targetAudience !== 'SPECIFIC_ACADEMIC_YEAR' &&
    announcement.academicYears &&
    announcement.academicYears.length > 0
  ) {
    if (isStudent && !announcement.academicYears.includes(Number(user.year))) return false;
  }

  if (
    announcement.targetAudience !== 'SPECIFIC_PROGRAM' &&
    announcement.programs &&
    announcement.programs.length > 0
  ) {
    const userProg = (user.program || user.department || '').toLowerCase();
    const progHit = announcement.programs.some(
      (p) => userProg.includes(p.toLowerCase()) || p.toLowerCase().includes(userProg)
    );
    if (isStudent && !progHit) return false;
  }

  if (
    announcement.targetAudience !== 'SELECTED_STUDENT_GROUPS' &&
    announcement.studentGroupIds &&
    announcement.studentGroupIds.length > 0
  ) {
    if (isStudent && !matchesStudentGroup(user, announcement.studentGroupIds)) return false;
  }

  return true;
}

export function resolveTargetUsers(announcement: Announcement): User[] {
  return db.getUsers().filter((u) => isUserEligibleForAnnouncement(u, announcement));
}

export function logAnnouncementAudit(params: {
  announcementId?: string;
  publisherPermissionId?: string;
  actor: User;
  action: AnnouncementAuditAction;
  reason?: string;
  previousValues?: Record<string, any>;
  newValues?: Record<string, any>;
}) {
  return db.addAnnouncementAuditLog({
    id: `ann_audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    announcementId: params.announcementId,
    publisherPermissionId: params.publisherPermissionId,
    actorId: params.actor.id,
    actorName: params.actor.name,
    institutionId: normalizeInstitutionId(params.actor.institutionId),
    action: params.action,
    reason: params.reason,
    previousValues: params.previousValues,
    newValues: params.newValues,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Non-blocking batched notification delivery with strict duplicate prevention.
 * Only notifies eligible targeted users inside the same institution.
 */
export function dispatchAnnouncementNotificationsBatched(
  announcement: Announcement,
  socketManager?: SocketManager
): { queuedCount: number } {
  const targets = resolveTargetUsers(announcement);
  if (targets.length === 0) {
    return { queuedCount: 0 };
  }

  const now = new Date().toISOString();
  db.updateAnnouncement(announcement.id, { notificationsDispatchedAt: now });

  const batchSize = 50;
  let cursor = 0;

  const processBatch = () => {
    const slice = targets.slice(cursor, cursor + batchSize);
    slice.forEach((recipient) => {
      // Prevent duplicate notifications for the same announcement + recipient
      if (db.hasAnnouncementNotification(recipient.id, announcement.id)) {
        return;
      }

      const notif: Notification = {
        id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        recipientId: recipient.id,
        type: 'ADMIN_ANNOUNCEMENT',
        title: 'New Official Announcement',
        message: `${announcement.publisherDesignation} has published a new announcement: ${announcement.title}.`,
        relatedUserId: announcement.publisherId,
        relatedAnnouncementId: announcement.id,
        read: false,
        createdAt: new Date().toISOString(),
      };

      const saved = db.createNotification(notif);
      if (socketManager) {
        socketManager.emitNotification(recipient.id, saved);
        socketManager.sendToUser(recipient.id, 'announcement:new', announcement);
      }
    });

    cursor += batchSize;
    if (cursor < targets.length) {
      setImmediate(processBatch);
    }
  };

  setImmediate(processBatch);
  return { queuedCount: targets.length };
}

/**
 * Sweeps scheduled announcements due for publication and published announcements past expiry.
 * Runs via server timer AND on-demand before reads so state is always accurate.
 */
export function processScheduledAndExpiredAnnouncements(socketManager?: SocketManager): {
  publishedCount: number;
  expiredCount: number;
} {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  let publishedCount = 0;
  let expiredCount = 0;

  const all = db.getAllAnnouncements();
  all.forEach((ann) => {
    if (ann.status === 'SCHEDULED' && ann.publishAt) {
      const publishMs = new Date(ann.publishAt).getTime();
      if (!Number.isNaN(publishMs) && publishMs <= nowMs) {
        const updated = db.updateAnnouncement(ann.id, {
          status: 'PUBLISHED',
          publishedAt: nowIso,
        });
        if (updated) {
          publishedCount++;
          db.addAnnouncementAuditLog({
            id: `ann_audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            announcementId: updated.id,
            actorId: updated.publisherId,
            actorName: updated.publisherName || 'System Scheduler',
            institutionId: normalizeInstitutionId(updated.institutionId),
            action: 'AUTO_PUBLISHED_SCHEDULED',
            newValues: { status: 'PUBLISHED', publishedAt: nowIso },
            timestamp: nowIso,
          });
          dispatchAnnouncementNotificationsBatched(updated, socketManager);
        }
      }
    }

    if (ann.status === 'PUBLISHED' && ann.expiresAt) {
      const expMs = new Date(ann.expiresAt).getTime();
      if (!Number.isNaN(expMs) && expMs <= nowMs) {
        const updated = db.updateAnnouncement(ann.id, { status: 'EXPIRED' });
        if (updated) {
          expiredCount++;
          db.addAnnouncementAuditLog({
            id: `ann_audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            announcementId: updated.id,
            actorId: 'system_scheduler',
            actorName: 'Announcement Scheduler',
            institutionId: normalizeInstitutionId(updated.institutionId),
            action: 'EXPIRED',
            newValues: { status: 'EXPIRED', expiresAt: updated.expiresAt },
            timestamp: nowIso,
          });
        }
      }
    }
  });

  return { publishedCount, expiredCount };
}

let schedulerHandle: ReturnType<typeof setInterval> | null = null;

export function startAnnouncementScheduler(socketManager?: SocketManager) {
  if (schedulerHandle) return;
  // Immediate boot sweep
  processScheduledAndExpiredAnnouncements(socketManager);
  // Periodic sweep every 15 seconds (server-side, independent of browser sessions)
  schedulerHandle = setInterval(() => {
    processScheduledAndExpiredAnnouncements(socketManager);
  }, 15_000);
  if (schedulerHandle.unref) {
    schedulerHandle.unref();
  }
}

export function computeAnnouncementAnalytics(announcement: Announcement) {
  const targetedUsers = resolveTargetUsers(announcement);
  const targetedIdSet = new Set(targetedUsers.map((u) => u.id));

  const reads = db.getAnnouncementReads(announcement.id).filter((r) => targetedIdSet.has(r.userId));
  const acks = db.getAnnouncementAcknowledgements(announcement.id).filter((a) => targetedIdSet.has(a.userId));

  const totalTargeted = targetedUsers.length;
  const readCount = reads.length;
  const acknowledgedCount = acks.length;
  const unacknowledgedCount = Math.max(0, totalTargeted - acknowledgedCount);

  const readPercentage = totalTargeted > 0 ? Math.round((readCount / totalTargeted) * 100) : 0;
  const acknowledgementPercentage =
    totalTargeted > 0 ? Math.round((acknowledgedCount / totalTargeted) * 100) : 0;

  // Aggregated department breakdown (safe summary, no unauthorized PII exposure)
  const readUserSet = new Set(reads.map((r) => r.userId));
  const ackUserSet = new Set(acks.map((a) => a.userId));
  const deptMap = new Map<
    string,
    { department: string; targeted: number; read: number; acknowledged: number }
  >();

  targetedUsers.forEach((u) => {
    const dept = u.department || 'General';
    if (!deptMap.has(dept)) {
      deptMap.set(dept, { department: dept, targeted: 0, read: 0, acknowledged: 0 });
    }
    const row = deptMap.get(dept)!;
    row.targeted += 1;
    if (readUserSet.has(u.id)) row.read += 1;
    if (ackUserSet.has(u.id)) row.acknowledged += 1;
  });

  return {
    announcementId: announcement.id,
    title: announcement.title,
    status: announcement.status,
    requiresAcknowledgement: announcement.requiresAcknowledgement,
    totalTargeted,
    readCount,
    acknowledgedCount,
    unacknowledgedCount,
    readPercentage,
    acknowledgementPercentage,
    departmentBreakdown: Array.from(deptMap.values()).sort((a, b) => b.targeted - a.targeted),
    auditLogs: db.getAnnouncementAuditLogs({
      institutionId: normalizeInstitutionId(announcement.institutionId),
      announcementId: announcement.id,
      limit: 30,
    }),
  };
}
