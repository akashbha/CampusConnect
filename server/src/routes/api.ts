import { campusRouter } from './campus';
import { createAccountsRouter, isAccountEmailConfigured, issueAccountLink } from './accounts';
import { normalizeInstitutionId } from '../services/announcementService';
import { Router, Response } from 'express';
import { db } from '../db/store';
import {
  AuthenticatedRequest,
  authenticate,
  requireAdmin,
  requireRoles,
  requireCollegeAdmin,
  requireFaculty,
  requireStudent,
  generateTokens,
  verifyRefreshToken,
  hashPassword,
  comparePassword,
  comparePasswordAsync,
} from '../utils/auth';
import { calculateMatch, getRankedMatches } from '../services/matchingEngine';
import { SocketManager } from '../sockets/socketHandler';
import { sendEmail } from '../utils/mailer';
import { createAnnouncementsRouter } from './announcements';
import { createCounsellingRouter } from './counselling';
import { createResearchRouter } from './research';
import { imageAttachment } from '../../../src/shared/media';
import {
  paginate,
  isSafeHttpUrl,
  isSafeMediaOrUrl,
  isSameInstitution,
  isPrivilegedForInstitution,
  canViewOpportunity,
} from '../utils/httpHelpers';

import {
  User,
  Opportunity,
  CollaborationRequest,
  Message,
  Review,
  Report,
  Event,
  UserRole,
  Announcement,
  DepartmentInfo,
} from '../../../src/shared/types';

export function createApiRouter(socketManager?: SocketManager): Router {

function getMimeTypeFromBase64(base64Str: string): string {
  // Strip off data:image/jpeg;base64, prefix if present
  const base64Data = base64Str.split(',')[1] || base64Str;
  
  // Get first 16 bytes (approx 22 base64 chars)
  const headerBase64 = base64Data.substring(0, 24);
  const buffer = Buffer.from(headerBase64, 'base64');
  
  if (buffer.length < 4) return 'unknown';

  const hex = buffer.toString('hex').toUpperCase();

  if (hex.startsWith('FFD8FF')) return 'image/jpeg';
  if (hex.startsWith('89504E47')) return 'image/png';
  if (hex.startsWith('25504446')) return 'application/pdf';
  // WEBP format starts with RIFF, then 4 bytes size, then WEBP
  if (hex.startsWith('52494646') && hex.substring(16, 24) === '57454250') return 'image/webp';

  return 'application/octet-stream';
}

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
};
  const router = Router();
  const authRateMap = new Map<string, { count: number; resetAt: number }>();
  const checkAuthLimit = (key: string, max: number, windowMs: number): boolean => {
    const now = Date.now();
    const cur = authRateMap.get(key);
    if (!cur || cur.resetAt <= now) {
      authRateMap.set(key, { count: 1, resetAt: now + windowMs });
      if (authRateMap.size > 10_000) {
        for (const [k, v] of authRateMap) if (v.resetAt <= now) authRateMap.delete(k);
      }
      return true;
    }
    if (cur.count >= max) return false;
    cur.count++;
    return true;
  };
  router.use((req, res, next) => {
    const p = req.path;
    if (req.method !== 'POST') return next();
    if (p === '/auth/login' || p === '/auth/student/login' || p === '/auth/professor/login' || p === '/auth/institution/login') {
      const emailKey = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      if (!checkAuthLimit(`ip:${req.ip}:login`, 300, 60_000) || (emailKey && !checkAuthLimit(`acct:${req.ip}:${emailKey}`, 15, 15 * 60_000))) {
        return res.status(429).json({
          success: false,
          error: { code: 'RATE_LIMITED', message: 'Too many sign-in attempts. Please try again later.' },
        });
      }
    } else if (p === '/auth/register' || p === '/auth/student/register') {
      if (!checkAuthLimit(`ip:${req.ip}:register`, 30, 15 * 60_000)) {
        return res.status(429).json({
          success: false,
          error: { code: 'RATE_LIMITED', message: 'Too many registration attempts. Please try again later.' },
        });
      }
    } else if (p === '/auth/refresh') {
      if (!checkAuthLimit(`ip:${req.ip}:refresh`, 300, 60_000)) {
        return res.status(429).json({
          success: false,
          error: { code: 'RATE_LIMITED', message: 'Too many token refresh attempts. Please try again later.' },
        });
      }
    }
    next();
  });
  router.use('/campus', campusRouter);
  router.use(createAccountsRouter());

  // ==========================================
  // AUTH ROUTES
  // ==========================================
  router.post('/auth/register', async (req, res) => {
    const {
      name,
      email,
      password,
      studentId,
      usn,
      degreeLevel,
      program,
      department,
      year,
      semester,
      skills,
      bio,
      role = 'STUDENT',
    } = req.body;

    if (!email || !password || !name || !department) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Name, institutional email, password, and department are required.' },
      });
    }

    if (typeof email !== 'string' || typeof password !== 'string' || typeof name !== 'string' || typeof department !== 'string' ||
        password.length < 8 || ['Student@123', 'Faculty@123', 'Principal@123', 'Admin@123'].includes(password)) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Enter valid account details and a unique password of at least 8 characters.' },
      });
    }

    const allowedDomain = process.env.ALLOWED_EMAIL_DOMAIN || 'rvce.edu.in';
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail.endsWith(`@${allowedDomain.toLowerCase()}`)) {
      return res.status(403).json({
        success: false,
        error: { code: 'INVALID_DOMAIN', message: `Registration is restricted to ${allowedDomain} emails.` },
      });
    }

    if (role !== 'STUDENT') {
      return res.status(403).json({ success: false, error: { code: 'ROLE_REQUIRES_APPROVAL', message: 'Faculty and administrator accounts must be provisioned by your institution.' } });
    }

    const resolvedUsn = String(studentId || usn || '').trim().toUpperCase();
    if (!resolvedUsn) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'USN is required for students.' },
      });
    }

    const usnRegex = /^1RV[0-9]{2}[A-Z]{2,4}[0-9]{2,3}$/i;
    if (!usnRegex.test(resolvedUsn)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_USN_FORMAT', message: 'Invalid USN format. Example: 1RV21CS045 or 1RV23SCS01' },
      });
    }

    const existing = db.getUserByEmail(normalizedEmail);
    if (existing) {
      return res.status(409).json({
        success: false,
        error: { code: 'EMAIL_ALREADY_EXISTS', message: 'An account with this institutional email already exists.' },
      });
    }

    const existingUsn = db.getUsers().find(
      (u) => u.usn?.toLowerCase() === resolvedUsn.toLowerCase() || u.studentId?.toLowerCase() === resolvedUsn.toLowerCase()
    );
    if (existingUsn) {
      return res.status(409).json({
        success: false,
        error: { code: 'USN_ALREADY_EXISTS', message: 'An account with this USN already exists.' },
      });
    }

    const emailConfigured = isAccountEmailConfigured();
    if (process.env.NODE_ENV === 'production' && !emailConfigured) {
      return res.status(503).json({
        success: false,
        error: {
          code: 'EMAIL_NOT_CONFIGURED',
          message: 'Student verification email is not configured. Contact your administrator.',
        },
      });
    }

    const now = new Date().toISOString();
    const newUser: User = {
      id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: name.trim(),
      email: normalizedEmail,
      institutionId: 'inst_rvce',
      studentId: resolvedUsn,
      usn: resolvedUsn,
      degreeLevel: degreeLevel === 'PG' ? 'PG' : 'UG',
      program: program || (degreeLevel === 'PG' ? 'M.Tech Computer Science' : 'B.E. Computer Science'),
      department: department.trim(),
      year: Number(year) || 1,
      semester: Number(semester) || (Number(year) ? Number(year) * 2 - 1 : 1),
      avatar: `https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80`,
      bio: typeof bio === 'string' && bio.trim() ? bio.trim() : 'Student looking to build meaningful cross-department projects.',
      skills: Array.isArray(skills) ? skills.filter((s) => typeof s === 'string').map((s) => s.trim()).filter(Boolean) : [],
      interests: [],
      languages: ['English'],
      availability: 'AVAILABLE',
      verified: false,
      verificationStatus: 'PENDING',
      emailVerified: false,
      role: 'STUDENT',
      status: 'PENDING_VERIFICATION',
      lastSeen: now,
      createdAt: now,
      updatedAt: now,
      researchInterests: [],
      areasOfExpertise: [],
      qualifications: [],
      stats: {
        completedProjects: 0,
        collaborationCount: 0,
        rating: 0,
        reviewCount: 0,
      },
    };

    (newUser as any).passwordHash = hashPassword(password);
    (newUser as any).sessionVersion = 0;
    db.createUser(newUser);

    let verificationSent = false;
    let expiresAt: string | undefined;
    if (emailConfigured) {
      try {
        const issued = await issueAccountLink('email_verify', newUser.email, { userId: newUser.id });
        verificationSent = true;
        expiresAt = issued.expiresAt;
      } catch (err: any) {
        db.deleteUser(newUser.id);
        return res.status(503).json({
          success: false,
          error: {
            code: err?.code || 'EMAIL_DELIVERY_FAILED',
            message: 'Could not send verification email. Please try again later.',
          },
        });
      }
    }

    const safeUser = db.sanitizeUser(newUser);
    return res.status(201).json({
      success: true,
      message: verificationSent
        ? 'Account created. Check your institutional email to verify ownership before signing in.'
        : 'Account created and pending email verification.',
      data: {
        user: safeUser,
        requiresEmailVerification: true,
        verificationSent,
        ...(expiresAt ? { expiresAt } : {}),
      },
    });
  });

  router.post('/auth/login', async (req, res) => {
    const { email, password, expectedRole } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Email and password are required.' },
      });
    }

    const user = db.getUserByLoginIdentifier(email);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid institutional email or password.' },
      });
    }

    const isValid =
      typeof password === 'string' &&
      Boolean((user as any).passwordHash) &&
      (await comparePasswordAsync(password, (user as any).passwordHash));
    if (!isValid) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid institutional email or password.' },
      });
    }

    if (process.env.NODE_ENV === 'production' && ['Student@123', 'Faculty@123', 'Principal@123', 'Admin@123'].includes(password)) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid institutional email or password.' },
      });
    }

    if (user.status === 'SUSPENDED') {
      return res.status(403).json({
        success: false,
        error: { code: 'ACCOUNT_SUSPENDED', message: 'Account is suspended. Please contact institutional administration.' },
      });
    }

    if (user.status === 'PENDING_VERIFICATION' || (user.role === 'STUDENT' && user.emailVerified === false)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'EMAIL_NOT_VERIFIED',
          message: 'Please verify your institutional email address before signing in.',
          email: user.email,
        },
      });
    }

    // Role-specific check if user attempted logging in from a dedicated portal
    if (expectedRole) {
      const isRoleMatch = 
        expectedRole === user.role ||
        ((expectedRole === 'FACULTY' || expectedRole === 'PROFESSOR') && (user.role === 'FACULTY' || user.role === 'PROFESSOR')) ||
        (expectedRole === 'ADMIN' && (user.role === 'ADMIN' || user.role === 'COLLEGE_ADMIN')) ||
        (expectedRole === 'COLLEGE_ADMIN' && (user.role === 'COLLEGE_ADMIN' || user.role === 'ADMIN'));

      if (!isRoleMatch) {
        let suggestedRoute = '/student/login';
        let friendlyRole = 'Student';
        if (user.role === 'FACULTY' || user.role === 'PROFESSOR') {
          suggestedRoute = '/professor/login';
          friendlyRole = 'Faculty / Professor';
        } else if (user.role === 'COLLEGE_ADMIN' || user.role === 'ADMIN') {
          suggestedRoute = '/institution/login';
          friendlyRole = 'Institution Admin / College Head';
        }

        return res.status(403).json({
          success: false,
          error: {
            code: 'PORTAL_ROLE_MISMATCH',
            message: `This account is registered as a ${friendlyRole}. Please use the ${friendlyRole} Portal to sign in.`,
            actualRole: user.role,
            suggestedRoute,
          },
        });
      }
    }

    // Update lastSeen
    db.updateUser(user.id, { lastSeen: new Date().toISOString() });

    const tokens = generateTokens(user.id);
    const safeUser = db.sanitizeUser(user);

    res.cookie('campus_connect_refresh_token', tokens.refreshToken, {
      ...REFRESH_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    return res.json({
      success: true,
      data: { user: safeUser, tokens: { accessToken: tokens.accessToken } },
    });
  });

  router.post('/auth/refresh', (req, res) => {
    const refreshToken = req.cookies?.campus_connect_refresh_token || req.body.refreshToken;
    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        error: { code: 'REFRESH_TOKEN_REQUIRED', message: 'Refresh token is required.' },
      });
    }

    const payload = verifyRefreshToken(refreshToken);
    if (!payload) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_REFRESH_TOKEN', message: 'Invalid or expired refresh token.' },
      });
    }

    const user = db.getUserById(payload.userId);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found.' },
      });
    }
    if (user.status === 'SUSPENDED') {
      return res.status(403).json({
        success: false,
        error: { code: 'ACCOUNT_SUSPENDED', message: 'Account is suspended.' },
      });
    }
    if (user.status === 'PENDING_VERIFICATION' || (user.role === 'STUDENT' && user.emailVerified === false)) {
      return res.status(403).json({
        success: false,
        error: { code: 'EMAIL_NOT_VERIFIED', message: 'Please verify your institutional email address before continuing.' },
      });
    }

    const tokens = generateTokens(user.id);
    res.cookie('campus_connect_refresh_token', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });
    return res.json({
      success: true,
      data: { tokens: { accessToken: tokens.accessToken } },
    });
  });

  router.post('/auth/logout', authenticate, (req: AuthenticatedRequest, res) => {
    if (req.user) {
      const currentVersion = (req.user as any).sessionVersion || 0;
      db.updateUser(req.user.id, {
        lastSeen: new Date().toISOString(),
        sessionVersion: currentVersion + 1,
      } as any);
    }
    res.clearCookie('campus_connect_refresh_token', REFRESH_COOKIE_OPTIONS);
    return res.json({ success: true, message: 'Logged out successfully.' });
  });

  router.get('/auth/me', authenticate, (req: AuthenticatedRequest, res) => {
    return res.json({ success: true, data: db.sanitizeUser(req.user!) });
  });

  // Specialized Role Auth Endpoints
  router.post('/auth/student/register', (req, res, next) => {
    req.body.role = 'STUDENT';
    return (router as any).handle(Object.assign(req, { url: '/auth/register' }), res, next);
  });
  
  router.post('/auth/student/login', (req, res, next) => {
    req.body.expectedRole = 'STUDENT';
    return (router as any).handle(Object.assign(req, { url: '/auth/login' }), res, next);
  });

  router.post('/auth/professor/register', (req, res, next) => {
    req.body.role = 'FACULTY';
    return (router as any).handle(Object.assign(req, { url: '/auth/register' }), res, next);
  });

  router.post('/auth/professor/login', (req, res, next) => {
    req.body.expectedRole = 'FACULTY';
    return (router as any).handle(Object.assign(req, { url: '/auth/login' }), res, next);
  });

  router.post('/auth/faculty/register', (req, res, next) => {
    req.body.role = 'FACULTY';
    return (router as any).handle(Object.assign(req, { url: '/auth/register' }), res, next);
  });

  router.post('/auth/faculty/login', (req, res, next) => {
    req.body.expectedRole = 'FACULTY';
    return (router as any).handle(Object.assign(req, { url: '/auth/login' }), res, next);
  });

  router.post('/auth/institution/register', (req, res, next) => {
    req.body.role = 'COLLEGE_ADMIN';
    return (router as any).handle(Object.assign(req, { url: '/auth/register' }), res, next);
  });

  router.post('/auth/institution/login', (req, res, next) => {
    req.body.expectedRole = 'COLLEGE_ADMIN';
    return (router as any).handle(Object.assign(req, { url: '/auth/login' }), res, next);
  });

  router.post('/auth/verify-email', authenticate, requireCollegeAdmin, (req: AuthenticatedRequest, res) => {
    const user = db.getUserByEmail(req.body.email || '');
    if (!user || user.role !== 'STUDENT' ||
        normalizeInstitutionId(user.institutionId) !== normalizeInstitutionId(req.user?.institutionId)) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Student not found.' } });
    }
    db.updateUser(user.id, { verified: true, verificationStatus: 'VERIFIED' });
    return res.json({ success: true, message: 'Student verified.' });
  });

  // Demo accounts list for seamless testing
  router.get('/auth/demo-accounts', (req, res) => {
    if (process.env.NODE_ENV === 'production') return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Demo unavailable.' } });
    const users = db.getUsers().map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      department: u.department,
      year: u.year,
      semester: u.semester,
      role: u.role,
      avatar: u.avatar,
      usn: u.usn || u.studentId,
      studentId: u.studentId || u.usn,
      facultyId: u.facultyId,
      designation: u.designation,
      skills: u.skills,
    }));
    return res.json({ success: true, data: users });
  });

  // ==========================================
  // USERS / PROFILE / DISCOVERY
  // ==========================================
  router.get('/users', authenticate, (req: AuthenticatedRequest, res) => {
    const { search, department, year, skill, availability, role, sort = 'best_match' } = req.query;
    const callerInst = normalizeInstitutionId(req.user!.institutionId);
    let list = db
      .getUsers()
      .filter(
        (u) =>
          u.status === 'ACTIVE' &&
          u.role !== 'ADMIN' &&
          (req.user!.role === 'ADMIN' || normalizeInstitutionId(u.institutionId) === callerInst)
      );

    // Role filter (e.g. /api/users?role=STUDENT)
    if (role && typeof role === 'string') {
      const roleUpper = role.trim().toUpperCase();
      if (roleUpper === 'FACULTY' || roleUpper === 'PROFESSOR') {
        list = list.filter((u) => u.role === 'FACULTY' || u.role === 'PROFESSOR');
      } else {
        list = list.filter((u) => u.role === roleUpper);
      }
    }

    // Exclude current user from discover list
    if (req.user) {
      list = list.filter((u) => u.id !== req.user!.id);
    }

    // Filter by search query (name, skill, department, bio)
    if (search && typeof search === 'string') {
      const q = search.toLowerCase();
      list = list.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.department.toLowerCase().includes(q) ||
          u.bio.toLowerCase().includes(q) ||
          u.skills.some((s) => s.toLowerCase().includes(q)) ||
          u.interests.some((i) => i.toLowerCase().includes(q))
      );
    }

    // Department filter
    if (department && typeof department === 'string') {
      list = list.filter((u) => u.department.toLowerCase() === department.toLowerCase());
    }

    // Year filter
    if (year && typeof year === 'string') {
      list = list.filter((u) => u.year?.toString().toLowerCase() === year.toLowerCase());
    }

    // Skill filter
    if (skill && typeof skill === 'string') {
      const sLower = skill.toLowerCase();
      list = list.filter((u) => u.skills.some((s) => s.toLowerCase().includes(sLower)));
    }

    // Availability filter
    if (availability && typeof availability === 'string') {
      list = list.filter((u) => u.availability === availability);
    }

    // Cap the list before computing expensive match scores
    if (list.length > 200) {
      list = list.slice(0, 200);
    }

    // Attach match score if current user is logged in
    const currentUser = req.user;
    const mapped = list.map((candidate) => {
      const matchData = currentUser ? calculateMatch(currentUser, candidate) : undefined;
      return {
        ...db.sanitizeUser(candidate),
        matchScore: matchData?.score ?? 0,
        matchReasons: matchData?.reasons || [],
      };
    });

    // Sorting
    if (sort === 'best_match') {
      mapped.sort((a, b) => b.matchScore - a.matchScore);
    } else if (sort === 'highest_rated') {
      mapped.sort((a, b) => (b.stats?.rating || 0) - (a.stats?.rating || 0));
    } else if (sort === 'most_active') {
      mapped.sort((a, b) => (b.stats?.collaborationCount || 0) - (a.stats?.collaborationCount || 0));
    } else if (sort === 'newest') {
      mapped.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    const paged = paginate(mapped, req.query.page, req.query.limit);
    return res.json({ success: true, data: paged.data, pagination: paged.pagination, total: mapped.length });
  });

  router.get('/users/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const user = db.getUserById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }
    if (req.user!.role !== 'ADMIN' && !isSameInstitution(req.user!.institutionId, user.institutionId)) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Cross-institution access denied.' } });
    }

    const portfolioItems = db.getPortfolioItems(user.id);
    const reviews = db.getReviewsForUser(user.id);
    const projects = db.getOpportunities().filter((p) => (p.members || []).includes(user.id) && canViewOpportunity(req.user!, p));

    // Calculate match score if viewing another user
    let matchData = undefined;
    if (req.user && req.user.id !== user.id) {
      matchData = calculateMatch(req.user, user);
    }

    // Check if connected (accepted request exists)
    let isConnected = false;
    let pendingRequest = false;
    if (req.user && req.user.id !== user.id) {
      const requests = db.getRequests().filter(
        (r) =>
          (r.senderId === req.user!.id && r.receiverId === user.id) ||
          (r.senderId === user.id && r.receiverId === req.user!.id)
      );
      isConnected = requests.some((r) => r.status === 'ACCEPTED');
      pendingRequest = requests.some((r) => r.status === 'PENDING');
    }

    return res.json({
      success: true,
      data: {
        ...db.sanitizeUser(user),
        portfolioItems,
        reviews,
        projects,
        matchData,
        isConnected,
        pendingRequest,
      },
    });
  });

  router.patch('/users/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const target = db.getUserById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }
    // Only user themselves or authorized admin can update
    if (req.user!.id !== req.params.id && !isPrivilegedForInstitution(req.user!, target.institutionId)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You can only update your own profile.' },
      });
    }

    const allowedFields = [
      'name',
      'avatar',
      'bio',
      'skills',
      'interests',
      'languages',
      'availability',
      'github',
      'linkedin',
      'portfolio',
      'resume',
      'year',
      'semester',
      'department',
      'degreeLevel',
      'program',
    ];

    const urlFields = new Set(['github', 'linkedin', 'portfolio', 'resume']);
    const stringFields = new Set(['name', 'bio', 'availability', 'department', 'degreeLevel', 'program']);
    const arrayFields = new Set(['skills', 'interests', 'languages']);
    const numberFields = new Set(['year', 'semester']);
    const updates: any = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        const val = req.body[field];
        if (field === 'avatar') {
          if (!isSafeMediaOrUrl(val)) {
            return res.status(400).json({ success: false, error: { code: 'INVALID_URL', message: 'Invalid avatar URL or image data.' } });
          }
          updates[field] = val;
        } else if (urlFields.has(field)) {
          if (!isSafeHttpUrl(val)) {
            return res.status(400).json({ success: false, error: { code: 'INVALID_URL', message: `Invalid URL for ${field}.` } });
          }
          updates[field] = val;
        } else if (stringFields.has(field)) {
          if (typeof val !== 'string') {
            return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: `${field} must be a string.` } });
          }
          updates[field] = val.trim().slice(0, field === 'bio' ? 2000 : 200);
        } else if (arrayFields.has(field)) {
          if (!Array.isArray(val) || !val.every((item) => typeof item === 'string')) {
            return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: `${field} must be an array of strings.` } });
          }
          updates[field] = val.map((item: string) => item.trim()).filter(Boolean).slice(0, 50);
        } else if (numberFields.has(field)) {
          const num = Number(val);
          if (!Number.isFinite(num) || num < 0 || num > 12) {
            return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: `${field} must be a valid number.` } });
          }
          updates[field] = Math.round(num);
        }
      }
    }

    const updated = db.updateUser(req.params.id, updates);
    return res.json({ success: true, data: db.sanitizeUser(updated) });
  });

  // Portfolio items
  router.post('/users/:id/portfolio', authenticate, (req: AuthenticatedRequest, res) => {
    const target = db.getUserById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }
    if (req.user!.id !== req.params.id && !isPrivilegedForInstitution(req.user!, target.institutionId)) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Unauthorized' } });
    }

    const { title, description, technologies, image, projectUrl, githubUrl } = req.body;
    if (!title || !description) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Title and description are required.' },
      });
    }
    if ((projectUrl && !isSafeHttpUrl(projectUrl)) || (githubUrl && !isSafeHttpUrl(githubUrl)) || (image && !isSafeMediaOrUrl(image))) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_URL', message: 'Portfolio links and images must use valid HTTP/HTTPS URLs or supported images.' },
      });
    }

    const now = new Date().toISOString();
    const item = db.addPortfolioItem({
      id: `port_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      ownerId: req.params.id,
      title: title.trim(),
      description: description.trim(),
      technologies: Array.isArray(technologies) ? technologies : [],
      image,
      projectUrl,
      githubUrl,
      createdAt: now,
      updatedAt: now,
    });

    return res.status(201).json({ success: true, data: item });
  });

  router.delete('/users/:id/portfolio/:itemId', authenticate, (req: AuthenticatedRequest, res) => {
    const target = db.getUserById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }
    if (req.user!.id !== req.params.id && !isPrivilegedForInstitution(req.user!, target.institutionId)) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Unauthorized' } });
    }

    const removed = db.deletePortfolioItem(req.params.itemId, req.params.id);
    if (!removed) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Item not found' } });
    }

    return res.json({ success: true, message: 'Portfolio item deleted successfully.' });
  });

  // ==========================================
  // SMART MATCHING ENGINE ROUTE
  // ==========================================
  router.get('/matches', authenticate, (req: AuthenticatedRequest, res) => {
    const matches = getRankedMatches(req.user!.id);
    return res.json({ success: true, data: matches });
  });

  router.get('/matches/:userId', authenticate, (req: AuthenticatedRequest, res) => {
    const targetUser = req.user!;
    const candidateUser = db.getUserById(req.params.userId);

    if (!candidateUser) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }
    if (targetUser.role !== 'ADMIN' && !isSameInstitution(targetUser.institutionId, candidateUser.institutionId)) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Cross-institution access denied.' } });
    }

    const match = calculateMatch(targetUser, candidateUser);
    return res.json({ success: true, data: match });
  });

  // ==========================================
  // PROJECTS & OPPORTUNITIES
  // ==========================================
  router.get('/opportunities', authenticate, (req: AuthenticatedRequest, res) => {
    const { department, category, status, search, skill } = req.query;
    let list = db.getOpportunities().filter((opp) => canViewOpportunity(req.user!, opp));


    if (department && typeof department === 'string') {
      list = list.filter((p) => (p.department || '').toLowerCase() === department.toLowerCase());
    }
    if (category && typeof category === 'string') {
      list = list.filter((p) => (p.category || '').toLowerCase() === category.toLowerCase());
    }
    if (status && typeof status === 'string' && status !== 'ALL') {
      if (status === 'RECRUITING') {
        list = list.filter((p) => p.status === 'RECRUITING' || p.status === 'OPEN');
      } else {
        list = list.filter((p) => p.status === status);
      }
    }
    if (skill && typeof skill === 'string') {
      const sLower = skill.toLowerCase();
      list = list.filter((p) => p.requiredSkills.some((s) => s.toLowerCase().includes(sLower)));
    }
    if (search && typeof search === 'string') {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    // Attach match score for current user
    const currentUser = req.user;
    const mapped = list.map((proj) => {
      let fitScore = 75;
      if (currentUser) {
        const matchingSkill = proj.requiredSkills.some((rs) =>
          currentUser.skills.some((us) => us.toLowerCase().includes(rs.toLowerCase()))
        );
        if (matchingSkill) fitScore = 94;
        if (proj.department !== currentUser.department) fitScore += 4;
      }
      return {
        ...proj,
        matchScore: Math.min(99, fitScore),
      };
    });

    const paged = paginate(mapped, req.query.page, req.query.limit);
    return res.json({ success: true, data: paged.data, pagination: paged.pagination, total: mapped.length });
  });

  router.post('/opportunities', authenticate, (req: AuthenticatedRequest, res) => {
    const { title, description, category, requiredSkills, teamSize, deadline, tags, status, progress, currentMilestone } = req.body;

    if (!title || !description || !category) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Title, description, and category are required.' },
      });
    }

    const normalizeProjectStatus = (raw?: unknown): string => {
      if (typeof raw !== 'string') return 'RECRUITING';
      const cleaned = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
      if (cleaned === 'OPEN') return 'OPEN';
      if (cleaned === 'PLANNING') return 'PLANNING';
      if (cleaned === 'RECRUITING') return 'RECRUITING';
      if (cleaned === 'IN_PROGRESS') return 'IN_PROGRESS';
      if (cleaned === 'COMPLETED') return 'COMPLETED';
      if (cleaned === 'CLOSED') return 'CLOSED';
      return raw.trim().toUpperCase();
    };
    const projStatus = normalizeProjectStatus(status) as Opportunity['status'];
    const defaultProgress =
      typeof progress === 'number'
        ? Math.min(100, Math.max(0, progress))
        : projStatus === 'PLANNING'
        ? 20
        : projStatus === 'IN_PROGRESS'
        ? 60
        : projStatus === 'COMPLETED'
        ? 100
        : 35;

    const defaultMilestone =
      currentMilestone ||
      (projStatus === 'PLANNING'
        ? 'Scope definition & technical specification'
        : projStatus === 'IN_PROGRESS'
        ? 'Sprint execution & active build'
        : projStatus === 'COMPLETED'
        ? 'Project completed & deliverables documented'
        : 'Recruiting cross-department team members');

    const now = new Date().toISOString();
    
    let opportunityType = req.body.opportunityType;
    let visibility = req.body.visibility;

    if (req.user!.role === 'STUDENT') {
      opportunityType = 'STUDENT_REQUIREMENT';
      visibility = 'STUDENTS_ONLY';
    } else if (req.user!.role === 'FACULTY') {
      opportunityType = opportunityType || 'FACULTY_PROJECT';
      visibility = 'STUDENTS_AND_FACULTY';
    } else if (req.user!.role === 'COLLEGE_ADMIN' || req.user!.role === 'ADMIN') {
      opportunityType = 'INDUSTRY_REQUIREMENT';
      visibility = 'FACULTY_ONLY';
    }

    const newProject: Opportunity = {
      id: `proj_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: title.trim(),
      description: description.trim(),
      createdBy: req.user!.id,
      creatorRole: req.user!.role,
      creatorId: req.user!.id, // fallback for legacy
      institutionId: normalizeInstitutionId(req.user!.institutionId),
      departmentId: req.user!.departmentId || req.user!.department,
      department: req.user!.department, // legacy
      opportunityType,
      visibility,
      coeId: req.body.coeId,
      category: category.trim(),
      requiredSkills: Array.isArray(requiredSkills) ? requiredSkills : [],
      requiredDepartments: req.body.requiredDepartments || [],
      teamSize: Number(teamSize) || 4,
      members: [req.user!.id], // legacy
      currentMembers: [req.user!.id],
      deadline: deadline || new Date(Date.now() + 60 * 86400000).toISOString(),
      status: projStatus,
      progress: defaultProgress,
      currentMilestone: defaultMilestone,
      tags: Array.isArray(tags) ? tags : [],
      applicationMode: req.body.applicationMode || 'OPEN',
      industryPartner: req.body.industryPartner,
      createdAt: now,
      updatedAt: now,
    };


    const saved = db.createOpportunity(newProject);
    return res.status(201).json({ success: true, data: saved });
  });

  router.get('/opportunities/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const project = db.getOpportunityById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found' } });
    }
    if (!canViewOpportunity(req.user!, project)) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You are not authorized to view this opportunity.' } });
    }
    return res.json({ success: true, data: project });
  });

  router.patch('/opportunities/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const project = db.getOpportunityById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found' } });
    }

    if (project.creatorId !== req.user!.id && !isPrivilegedForInstitution(req.user!, project.institutionId)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only project creators or admins can update project details.' },
      });
    }

    const allowed = [
      'title',
      'description',
      'category',
      'requiredSkills',
      'teamSize',
      'deadline',
      'status',
      'progress',
      'currentMilestone',
      'tags',
    ];
    const updates: any = {};
    for (const k of allowed) {
      if (req.body[k] !== undefined) updates[k] = req.body[k];
    }
    if (updates.progress !== undefined) {
      updates.progress = Math.min(100, Math.max(0, Number(updates.progress) || 0));
    }

    const updated = db.updateOpportunity(req.params.id, updates);
    return res.json({ success: true, data: updated });
  });

  router.delete('/opportunities/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const project = db.getOpportunityById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found' } });
    }

    if (project.creatorId !== req.user!.id && !isPrivilegedForInstitution(req.user!, project.institutionId)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only project creators or admins can delete projects.' },
      });
    }

    db.deleteOpportunity(req.params.id);
    return res.json({ success: true, message: 'Project deleted successfully.' });
  });

  // ==========================================
  // /PROJECTS REST ALIAS (Compatibility Layer)
  // ==========================================
  const formatProject = (opp: Opportunity) => {
    const ownerId = opp.creatorId || opp.createdBy;
    const creator = opp.creator || (ownerId ? db.getPublicUserById(ownerId) : undefined);
    const memberIds = opp.members || opp.currentMembers || [];
    const memberUsers = memberIds.map((mId) => db.getPublicUserById(mId)).filter(Boolean) as User[];
    return {
      ...opp,
      id: opp.id,
      title: opp.title,
      description: opp.description,
      creatorId: opp.creatorId || opp.createdBy,
      creator,
      creatorName: creator?.name || 'Academic Project Lead',
      creatorRole: opp.creatorRole || creator?.role || 'STUDENT',
      creatorAvatar: creator?.avatar,
      department: opp.department || opp.departmentId || creator?.department || 'Interdisciplinary',
      category: opp.category || 'General',
      requiredSkills: opp.requiredSkills || [],
      teamSize: opp.teamSize || 4,
      members: memberIds,
      currentMembers: memberIds,
      memberUsers,
      deadline: opp.deadline || new Date(Date.now() + 30 * 86400000).toISOString(),
      status: opp.status || 'RECRUITING',
      progress: opp.progress !== undefined ? opp.progress : 40,
      progressPercentage: opp.progress !== undefined ? opp.progress : 40,
      currentMilestone: opp.currentMilestone || 'Active development sprint',
      tags: opp.tags || [],
      createdAt: opp.createdAt || new Date().toISOString(),
      updatedAt: opp.updatedAt || new Date().toISOString(),
    };
  };

  router.get('/projects', authenticate, (req: AuthenticatedRequest, res) => {
    const { department, category, status, search, skill } = req.query;
    let list = db.getOpportunities().filter((opp) => canViewOpportunity(req.user!, opp));

    if (department && typeof department === 'string') {
      list = list.filter((p) => p.department?.toLowerCase() === department.toLowerCase() || p.departmentId?.toLowerCase() === department.toLowerCase());
    }
    if (category && typeof category === 'string') {
      list = list.filter((p) => p.category?.toLowerCase() === category.toLowerCase());
    }
    if (status && typeof status === 'string' && status !== 'ALL') {
      if (status === 'RECRUITING') {
        list = list.filter((p) => p.status === 'RECRUITING' || p.status === 'OPEN');
      } else {
        list = list.filter((p) => p.status === status);
      }
    }
    if (skill && typeof skill === 'string') {
      const sLower = skill.toLowerCase();
      list = list.filter((p) => p.requiredSkills.some((s) => s.toLowerCase().includes(sLower)));
    }
    if (search && typeof search === 'string') {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    const formatted = list.map(formatProject);
    return res.json({ success: true, data: formatted, total: formatted.length });
  });

  router.post('/projects', authenticate, (req: AuthenticatedRequest, res) => {
    const {
      title,
      description,
      category,
      department,
      requiredSkills,
      teamSize,
      deadline,
      tags,
      status,
      progress,
      progressPercentage,
      currentMilestone,
    } = req.body;

    if (!title || !description) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Title and description are required.' },
      });
    }

    const user = req.user!;
    const normalizeProjectStatus = (raw?: unknown): string => {
      if (typeof raw !== 'string') return 'RECRUITING';
      const cleaned = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
      if (cleaned === 'OPEN') return 'OPEN';
      if (cleaned === 'PLANNING') return 'PLANNING';
      if (cleaned === 'RECRUITING') return 'RECRUITING';
      if (cleaned === 'IN_PROGRESS') return 'IN_PROGRESS';
      if (cleaned === 'COMPLETED') return 'COMPLETED';
      if (cleaned === 'CLOSED') return 'CLOSED';
      return raw.trim().toUpperCase();
    };
    const projStatus = normalizeProjectStatus(status) as Opportunity['status'];
    const resolvedProgress =
      typeof progressPercentage === 'number'
        ? progressPercentage
        : typeof progress === 'number'
        ? progress
        : 25;

    const now = new Date().toISOString();
    const newProject: Opportunity = {
      id: `proj_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: title.trim(),
      description: description.trim(),
      createdBy: user.id,
      creatorRole: user.role,
      creatorId: user.id,
      institutionId: normalizeInstitutionId(user.institutionId),
      departmentId: department || user.departmentId || user.department,
      department: department || user.department,
      opportunityType: user.role === 'STUDENT' ? 'STUDENT_REQUIREMENT' : 'FACULTY_PROJECT',
      visibility: user.role === 'STUDENT' ? 'STUDENTS_ONLY' : 'STUDENTS_AND_FACULTY',
      category: (category || 'Interdisciplinary').trim(),
      requiredSkills: Array.isArray(requiredSkills) ? requiredSkills : [],
      requiredDepartments: req.body.requiredDepartments || [],
      teamSize: Number(teamSize) || 4,
      members: [user.id],
      currentMembers: [user.id],
      deadline: deadline || new Date(Date.now() + 60 * 86400000).toISOString(),
      status: projStatus,
      progress: resolvedProgress,
      currentMilestone: currentMilestone || 'Team formation & requirements analysis',
      tags: Array.isArray(tags) ? tags : [],
      createdAt: now,
      updatedAt: now,
    };

    const saved = db.createOpportunity(newProject);
    return res.status(201).json({ success: true, data: formatProject(saved) });
  });

  router.get('/projects/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const project = db.getOpportunityById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found.' } });
    }
    if (!canViewOpportunity(req.user!, project)) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You are not authorized to view this project.' } });
    }
    return res.json({ success: true, data: formatProject(project) });
  });

  router.patch('/projects/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const project = db.getOpportunityById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found.' } });
    }

    if (project.creatorId !== req.user!.id && !isPrivilegedForInstitution(req.user!, project.institutionId)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only project creators or institution administrators can update projects.' },
      });
    }

    const allowedFields = [
      'title',
      'description',
      'category',
      'requiredSkills',
      'requiredDepartments',
      'teamSize',
      'deadline',
      'status',
      'progress',
      'currentMilestone',
      'tags',
      'applicationMode',
      'industryPartner',
      'coeId',
    ];
    const updates: Record<string, any> = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }
    if (req.body.progressPercentage !== undefined && updates.progress === undefined) {
      updates.progress = req.body.progressPercentage;
    }
    if (updates.progress !== undefined) {
      updates.progress = Math.min(100, Math.max(0, Number(updates.progress) || 0));
    }
    if (updates.status !== undefined) {
      const normalized = String(updates.status).trim().toUpperCase().replace(/[\s-]+/g, '_');
      if (!['PLANNING', 'RECRUITING', 'OPEN', 'IN_PROGRESS', 'COMPLETED', 'CLOSED'].includes(normalized)) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid project status.' },
        });
      }
      updates.status = normalized;
    }
    const updated = db.updateOpportunity(req.params.id, updates);
    return res.json({ success: true, data: formatProject(updated || project) });
  });

  router.delete('/projects/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const project = db.getOpportunityById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found.' } });
    }

    if (project.creatorId !== req.user!.id && !isPrivilegedForInstitution(req.user!, project.institutionId)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only project creators or institution administrators can delete projects.' },
      });
    }

    db.deleteOpportunity(req.params.id);
    return res.json({ success: true, message: 'Project deleted successfully.' });
  });

  // ==========================================
  // STRUCTURED COLLABORATION REQUESTS
  // Express Interest Workflow (Section 12 & 13)
  // ==========================================
  router.get('/requests', authenticate, (req: AuthenticatedRequest, res) => {
    const requests = db.getRequests(req.user!.id);
    const paged = paginate(requests, req.query.page, req.query.limit);
    return res.json({ success: true, data: paged.data, pagination: paged.pagination, total: requests.length });
  });

  router.post('/requests', authenticate, (req: AuthenticatedRequest, res) => {
    const { receiverId, projectId, purpose, requiredSkill, reason, expectedContribution, availability } = req.body;

    if (
      typeof receiverId !== 'string' ||
      typeof purpose !== 'string' ||
      typeof reason !== 'string' ||
      typeof expectedContribution !== 'string' ||
      !receiverId.trim() ||
      !purpose.trim() ||
      !reason.trim() ||
      !expectedContribution.trim()
    ) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Receiver, purpose, reason, and expected contribution are required.',
        },
      });
    }

    if (receiverId === req.user!.id) {
      return res.status(400).json({
        success: false,
        error: { code: 'CANNOT_REQUEST_SELF', message: 'You cannot send a collaboration request to yourself.' },
      });
    }

    const targetReceiver = db.getUserById(receiverId);
    if (!targetReceiver || targetReceiver.status !== 'ACTIVE' || !isSameInstitution(req.user!.institutionId, targetReceiver.institutionId)) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Target user not found in your institution.' },
      });
    }

    if (projectId !== undefined && projectId !== null && projectId !== '') {
      if (typeof projectId !== 'string') {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid projectId.' },
        });
      }
      const targetProj = db.getOpportunityById(projectId);
      if (!targetProj || !canViewOpportunity(req.user!, targetProj)) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Project not found or inaccessible.' },
        });
      }
    }

    // Check for existing pending request
    const existingPending = db.getRequests().find(
      (r) =>
        r.senderId === req.user!.id &&
        r.receiverId === receiverId &&
        r.projectId === projectId &&
        r.status === 'PENDING'
    );
    if (existingPending) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'PENDING_REQUEST_EXISTS',
          message: 'You already have a pending collaboration request for this project.',
        },
      });
    }

    // Check for rejected request within 7 days
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentRejected = db.getRequests().find(
      (r) =>
        r.senderId === req.user!.id &&
        r.receiverId === receiverId &&
        r.projectId === projectId &&
        r.status === 'REJECTED' &&
        new Date(r.updatedAt || r.createdAt) > sevenDaysAgo
    );
    if (recentRejected) {
      return res.status(429).json({
        success: false,
        error: {
          code: 'RECENTLY_REJECTED',
          message: 'You must wait 7 days before sending another request to this user for this project.',
        },
      });
    }

    const now = new Date().toISOString();
    const newRequest: CollaborationRequest = {
      id: `req_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      senderId: req.user!.id,
      receiverId,
      projectId: projectId || undefined,
      purpose: purpose.trim(),
      requiredSkill: (requiredSkill || 'Collaboration').trim(),
      reason: reason.trim(),
      expectedContribution: expectedContribution.trim(),
      availability: (availability || 'Flexible').trim(),
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };

    const saved = db.createRequest(newRequest);

    // Create notification for receiver
    const notif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: receiverId,
      type: 'REQUEST_RECEIVED',
      title: 'New Collaboration Request Received',
      message: `${req.user!.name} (${req.user!.department}) expressed interest to collaborate: "${saved.purpose}"`,
      relatedUserId: req.user!.id,
      relatedProjectId: projectId,
      relatedRequestId: saved.id,
      read: false,
      createdAt: now,
    });

    if (socketManager) {
      socketManager.emitNotification(receiverId, notif);
      socketManager.emitRequestUpdate(receiverId, 'request:new', saved);
    }

    return res.status(201).json({ success: true, data: saved });
  });

  const handleAcceptRequest = (req: AuthenticatedRequest, res: Response) => {
    const request = db.getRequestById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Request not found' } });
    }

    const receiverRecord = db.getUserById(request.receiverId);
    if (request.receiverId !== req.user!.id && !isPrivilegedForInstitution(req.user!, receiverRecord?.institutionId)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only the recipient can accept this collaboration request.' },
      });
    }

    if (request.status !== 'PENDING') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_STATE', message: `Cannot accept a request in '${request.status}' state.` },
      });
    }

    const now = new Date().toISOString();
    const updated = db.updateRequest(req.params.id, { status: 'ACCEPTED' });

    // 1. Create or activate conversation between participants
    let conversation = db.findConversationBetween(request.senderId, request.receiverId, request.projectId);
    if (!conversation) {
      conversation = db.createConversation({
        id: `conv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        participants: [request.senderId, request.receiverId],
        projectId: request.projectId,
        lastMessage: `Collaboration request accepted for "${request.purpose}"! You can now message each other.`,
        lastMessageAt: now,
        lastMessageSenderId: req.user!.id,
        createdAt: now,
        updatedAt: now,
      });

      // System message
      db.createMessage({
        id: `msg_sys_${Date.now()}`,
        conversationId: conversation.id,
        senderId: req.user!.id,
        content: `🤝 Collaboration request accepted! Welcome to the team discussion.`,
        createdAt: now,
      });
    }

    // 2. If connected to a project, add member only when the recipient manages or belongs to that project
    if (request.projectId) {
      const proj = db.getOpportunityById(request.projectId);
      const projMembers = proj?.members || [];
      const receiverAuthorized =
        proj &&
        isSameInstitution(proj.institutionId, receiverRecord?.institutionId) &&
        (proj.creatorId === request.receiverId ||
          proj.createdBy === request.receiverId ||
          projMembers.includes(request.receiverId));
      if (proj && receiverAuthorized && !projMembers.includes(request.senderId)) {
        db.updateOpportunity(request.projectId, {
          members: [...projMembers, request.senderId],
        });
      }
    }

    // 3. Update stats
    const sender = db.getUserById(request.senderId);
    if (sender) {
      const stats = sender.stats || { completedProjects: 0, collaborationCount: 0, rating: 5, reviewCount: 0 };
      stats.collaborationCount += 1;
      db.updateUser(sender.id, { stats });
    }
    const receiver = db.getUserById(request.receiverId);
    if (receiver) {
      const stats = receiver.stats || { completedProjects: 0, collaborationCount: 0, rating: 5, reviewCount: 0 };
      stats.collaborationCount += 1;
      db.updateUser(receiver.id, { stats });
    }

    // 4. Notify sender in real time
    const notif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: request.senderId,
      type: 'REQUEST_ACCEPTED',
      title: 'Collaboration Request Accepted! 🎉',
      message: `${req.user!.name} accepted your request to collaborate on "${request.purpose}". Start chatting now!`,
      relatedUserId: req.user!.id,
      relatedProjectId: request.projectId,
      relatedRequestId: request.id,
      read: false,
      createdAt: now,
    });

    if (socketManager) {
      socketManager.emitNotification(request.senderId, notif);
      socketManager.emitRequestUpdate(request.senderId, 'request:accepted', updated);
    }

    return res.json({
      success: true,
      data: { request: updated, conversationId: conversation?.id },
    });
  };

  const handleRejectRequest = (req: AuthenticatedRequest, res: Response) => {
    const request = db.getRequestById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Request not found' } });
    }

    const receiverRecord = db.getUserById(request.receiverId);
    if (request.receiverId !== req.user!.id && !isPrivilegedForInstitution(req.user!, receiverRecord?.institutionId)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only the recipient can reject this request.' },
      });
    }

    if (request.status !== 'PENDING') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_STATE', message: `Cannot reject a request in '${request.status}' state.` },
      });
    }

    const updated = db.updateRequest(req.params.id, { status: 'REJECTED' });

    const notif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: request.senderId,
      type: 'REQUEST_REJECTED',
      title: 'Collaboration Request Update',
      message: `${req.user!.name} is unable to collaborate on "${request.purpose}" at this time.`,
      relatedUserId: req.user!.id,
      relatedRequestId: request.id,
      read: false,
      createdAt: new Date().toISOString(),
    });

    if (socketManager) {
      socketManager.emitNotification(request.senderId, notif);
      socketManager.emitRequestUpdate(request.senderId, 'request:rejected', updated);
    }

    return res.json({ success: true, data: updated });
  };

  const handleCancelRequest = (req: AuthenticatedRequest, res: Response) => {
    const request = db.getRequestById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Request not found' } });
    }

    const senderRecord = db.getUserById(request.senderId);
    if (request.senderId !== req.user!.id && !isPrivilegedForInstitution(req.user!, senderRecord?.institutionId)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only the sender can cancel this request.' },
      });
    }

    if (request.status !== 'PENDING') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_STATE', message: `Cannot cancel a request in '${request.status}' state.` },
      });
    }

    const updated = db.updateRequest(req.params.id, { status: 'CANCELLED' });
    return res.json({ success: true, data: updated });
  };

  router.patch('/requests/:id/accept', authenticate, handleAcceptRequest);
  router.post('/requests/:id/accept', authenticate, handleAcceptRequest);

  router.patch('/requests/:id/reject', authenticate, handleRejectRequest);
  router.post('/requests/:id/reject', authenticate, handleRejectRequest);

  router.patch('/requests/:id/cancel', authenticate, handleCancelRequest);
  router.post('/requests/:id/cancel', authenticate, handleCancelRequest);

  const handleUpdateRequestStatus = (req: AuthenticatedRequest, res: Response) => {
    const targetStatus = req.body?.status;
    if (targetStatus === 'ACCEPTED') {
      return handleAcceptRequest(req, res);
    } else if (targetStatus === 'REJECTED') {
      return handleRejectRequest(req, res);
    } else if (targetStatus === 'CANCELLED') {
      return handleCancelRequest(req, res);
    } else {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_STATUS',
          message: 'Status must be ACCEPTED, REJECTED, or CANCELLED.',
        },
      });
    }
  };

  router.put('/requests/:id', authenticate, handleUpdateRequestStatus);
  router.patch('/requests/:id', authenticate, handleUpdateRequestStatus);

  // ==========================================
  // CONVERSATIONS & REAL-TIME CHAT (Section 14)
  // ==========================================
  router.get('/conversations', authenticate, (req: AuthenticatedRequest, res) => {
    const conversations = db.getConversationsForUser(req.user!.id);
    return res.json({ success: true, data: conversations });
  });

  router.get('/conversations/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const conv = db.getConversationById(req.params.id);
    if (!conv) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Conversation not found' } });
    }

    if (!conv.participants.includes(req.user!.id) && req.user!.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Unauthorized conversation access' },
      });
    }

    return res.json({ success: true, data: conv });
  });

  router.get('/conversations/:id/messages', authenticate, (req: AuthenticatedRequest, res) => {
    const conv = db.getConversationById(req.params.id);
    if (!conv) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Conversation not found' } });
    }

    if (!conv.participants.includes(req.user!.id) && req.user!.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Unauthorized message access' },
      });
    }

    const messages = db.getMessages(req.params.id);
    // Mark messages read by current user
    db.markMessagesRead(req.params.id, req.user!.id);

    return res.json({ success: true, data: messages });
  });

  router.post('/conversations/:id/messages', authenticate, (req: AuthenticatedRequest, res) => {
    const conv = db.getConversationById(req.params.id);
    if (!conv) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Conversation not found' } });
    }

    if (!conv.participants.includes(req.user!.id)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You are not a participant in this conversation.' },
      });
    }

    const { content, attachments } = req.body;
    const textContent = typeof content === 'string' ? content.trim() : '';
    const hasAttachments = Array.isArray(attachments) && attachments.length > 0;
    if (!textContent && !hasAttachments) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Message content or attachment is required.' },
      });
    }
    if (textContent.length > 2000) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Message must be 2000 characters or fewer.' },
      });
    }
    if (
      attachments !== undefined &&
      (!Array.isArray(attachments) ||
        attachments.length > 1 ||
        attachments.some(
          (attachment: any) =>
            !attachment ||
            typeof attachment.name !== 'string' ||
            attachment.name.length > 255 ||
            typeof attachment.type !== 'string' ||
            !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(attachment.type) ||
            typeof attachment.url !== 'string' ||
            !imageAttachment(attachment.url)
        ))
    ) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_ATTACHMENT', message: 'Choose a supported photo smaller than 1.4 MB.' },
      });
    }

    const now = new Date().toISOString();
    const msg: Message = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      conversationId: req.params.id,
      senderId: req.user!.id,
      content: textContent,
      attachments,
      deliveredAt: now,
      createdAt: now,
    };

    const saved = db.createMessage(msg);
    if (socketManager) {
      conv.participants.forEach((pId) => {
        socketManager.sendToUser(pId, 'message:new', saved);
      });
    }
    return res.status(201).json({ success: true, data: saved });
  });

  // ==========================================
  // EVENTS HUB (Section 19)
  // ==========================================
  router.get('/events', authenticate, (req: AuthenticatedRequest, res) => {
    const events = db.getEvents(req.user!.id);
    const paged = paginate(events, req.query.page, req.query.limit);
    return res.json({ success: true, data: paged.data, pagination: paged.pagination, total: events.length });
  });

  router.get('/events/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const ev = db.getEventById(req.params.id, req.user!.id);
    if (!ev) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Event not found' } });
    }
    return res.json({ success: true, data: ev });
  });

  router.post('/events', authenticate, (req: AuthenticatedRequest, res) => {
    const { title, description, banner, category, date, location, registrationUrl, departments } = req.body;

    if (!title || !description || !category || !date || !location) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Title, description, category, date, and location are required.' },
      });
    }
    if ((registrationUrl && !isSafeHttpUrl(registrationUrl)) || (banner && !isSafeMediaOrUrl(banner))) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_URL', message: 'Event URLs and banner images must use valid HTTP/HTTPS links or supported images.' },
      });
    }

    const now = new Date().toISOString();
    const newEvent: Event = {
      id: `evt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: title.trim(),
      description: description.trim(),
      banner:
        banner ||
        'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=800&q=80',
      category,
      date,
      location: location.trim(),
      registrationUrl,
      departments: Array.isArray(departments) ? departments : [req.user!.department],
      organizer: req.user!.name,
      organizerId: req.user!.id,
      participantsCount: 1,
      createdAt: now,
      updatedAt: now,
    };

    const saved = db.createEvent(newEvent);
    db.joinEvent(saved.id, req.user!.id);

    return res.status(201).json({ success: true, data: saved });
  });

  router.post('/events/:id/join', authenticate, (req: AuthenticatedRequest, res) => {
    const ev = db.getEventById(req.params.id, req.user!.id);
    if (!ev) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Event not found' } });
    }

    const success = db.joinEvent(req.params.id, req.user!.id);
    if (!success) {
      return res.status(409).json({
        success: false,
        error: { code: 'ALREADY_REGISTERED', message: 'You have already joined this event.' },
      });
    }

    // Add confirmation notification
    const eventNotif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: req.user!.id,
      type: 'EVENT_REGISTRATION',
      title: 'Event Registration Confirmed',
      message: `You are confirmed for ${ev.title}. We look forward to your participation!`,
      relatedEventId: ev.id,
      read: false,
      createdAt: new Date().toISOString(),
    });

    if (socketManager) {
      socketManager.emitNotification(req.user!.id, eventNotif);
    }

    const updated = db.getEventById(req.params.id, req.user!.id);
    return res.json({ success: true, data: updated, message: 'Successfully joined event!' });
  });

  // ==========================================
  // REVIEWS & RATINGS (Section 21)
  // ==========================================
  router.get('/users/:id/reviews', authenticate, (req: AuthenticatedRequest, res) => {
    const reviews = db.getReviewsForUser(req.params.id);
    return res.json({ success: true, data: reviews });
  });

  router.post('/reviews', authenticate, (req: AuthenticatedRequest, res) => {
    const { revieweeId, projectId, projectTitle, communication, technicalSkills, reliability, teamwork, comment } =
      req.body;

    if (!revieweeId || !comment) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Reviewee ID and qualitative comment are required.' },
      });
    }

    if (revieweeId === req.user!.id) {
      return res.status(400).json({
        success: false,
        error: { code: 'CANNOT_REVIEW_SELF', message: 'Self-rating is strictly prohibited.' },
      });
    }

    const reviewee = db.getUserById(revieweeId);
    if (!reviewee || !isSameInstitution(req.user!.institutionId, reviewee.institutionId)) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Reviewee not found.' },
      });
    }

    if (req.user!.role !== 'ADMIN') {
      const hasAcceptedRequest = db.getRequests().some(
        (reqItem) =>
          reqItem.status === 'ACCEPTED' &&
          ((reqItem.senderId === req.user!.id && reqItem.receiverId === revieweeId) ||
            (reqItem.senderId === revieweeId && reqItem.receiverId === req.user!.id))
      );
      const hasSharedProject = db.getOpportunities().some(
        (proj) => (proj.members || []).includes(req.user!.id) && (proj.members || []).includes(revieweeId)
      );
      if (!hasAcceptedRequest && !hasSharedProject) {
        return res.status(403).json({
          success: false,
          error: {
            code: 'COLLABORATION_REQUIRED',
            message: 'You can only review peers you have collaborated with on a project or accepted request.',
          },
        });
      }
    }

    // Prevent duplicate reviews for same collaboration
    if (db.hasReviewed(req.user!.id, revieweeId, projectId)) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'DUPLICATE_REVIEW',
          message: 'You have already submitted a collaboration review for this student.',
        },
      });
    }

    const c = Math.max(1, Math.min(5, Number(communication) || 5));
    const t = Math.max(1, Math.min(5, Number(technicalSkills) || 5));
    const r = Math.max(1, Math.min(5, Number(reliability) || 5));
    const tm = Math.max(1, Math.min(5, Number(teamwork) || 5));
    const overall = Number(((c + t + r + tm) / 4).toFixed(1));

    const newReview: Review = {
      id: `rev_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      reviewerId: req.user!.id,
      revieweeId,
      projectId,
      projectTitle: projectTitle || 'Collaborative Project',
      communication: c,
      technicalSkills: t,
      reliability: r,
      teamwork: tm,
      overall,
      comment: comment.trim(),
      createdAt: new Date().toISOString(),
    };

    const saved = db.createReview(newReview);

    // Notify reviewee
    const notif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: revieweeId,
      type: 'NEW_REVIEW',
      title: 'New Collaboration Review',
      message: `${req.user!.name} rated your collaboration: ${overall} / 5.0 stars.`,
      relatedUserId: req.user!.id,
      relatedProjectId: projectId,
      read: false,
      createdAt: new Date().toISOString(),
    });

    if (socketManager) {
      socketManager.emitNotification(revieweeId, notif);
    }

    return res.status(201).json({ success: true, data: saved });
  });

  // ==========================================
  // NOTIFICATIONS (Section 18)
  // ==========================================
  router.get('/notifications', authenticate, (req: AuthenticatedRequest, res) => {
    const list = db.getNotifications(req.user!.id);
    const paged = paginate(list, req.query.page, req.query.limit);
    return res.json({ success: true, data: paged.data, pagination: paged.pagination, total: list.length });
  });

  router.patch('/notifications/:id/read', authenticate, (req: AuthenticatedRequest, res) => {
    const success = db.markNotificationRead(req.params.id, req.user!.id);
    return res.json({ success });
  });

  router.patch('/notifications/read-all', authenticate, (req: AuthenticatedRequest, res) => {
    db.markAllNotificationsRead(req.user!.id);
    return res.json({ success: true, message: 'All notifications marked as read.' });
  });

  router.post('/notifications/test-push', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const notif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: user.id,
      type: 'REQUEST_RECEIVED',
      title: 'Real-Time Push Notification Test',
      message: 'Your browser desktop and in-app push alerts are live, synchronized, and connected in real-time!',
      read: false,
      createdAt: new Date().toISOString(),
    });

    if (socketManager) {
      socketManager.emitNotification(user.id, notif);
    }

    return res.json({ success: true, data: notif, message: 'Test push notification dispatched!' });
  });

  // ==========================================
  // REPORTS / TRUST & SAFETY (Section 16 & 22)
  // ==========================================
  router.post('/reports', authenticate, (req: AuthenticatedRequest, res) => {
    const { reportedUserId, reportedProjectId, reportedMessageId, reason, description } = req.body;

    if (!reason || !description) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Reason and description are required.' },
      });
    }

    const report: Report = {
      id: `rep_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      reporterId: req.user!.id,
      reportedUserId,
      reportedProjectId,
      reportedMessageId,
      reason: reason.trim(),
      description: description.trim(),
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    const saved = db.createReport(report);
    return res.status(201).json({ success: true, data: saved, message: 'Report submitted to campus moderators.' });
  });

  // ==========================================
  // ADMIN PANEL (Section 22)
  // ==========================================
  router.get('/admin/users', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const users = db
      .getUsers()
      .filter((u) => isPrivilegedForInstitution(req.user!, u.institutionId))
      .map((u) => db.sanitizeUser(u));
    return res.json({ success: true, data: users });
  });

  router.patch('/admin/users/:id/verify', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const target = db.getUserById(req.params.id);
    if (!target || !isPrivilegedForInstitution(req.user!, target.institutionId)) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }
    const { verified } = req.body;
    const user = db.updateUser(req.params.id, { verified: Boolean(verified) });
    return res.json({ success: true, data: db.sanitizeUser(user) });
  });

  router.patch('/admin/users/:id/suspend', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const target = db.getUserById(req.params.id);
    if (!target || !isPrivilegedForInstitution(req.user!, target.institutionId)) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }
    const { status } = req.body; // 'SUSPENDED' or 'ACTIVE'
    const nextStatus = status === 'ACTIVE' ? 'ACTIVE' : 'SUSPENDED';
    const user = db.updateUser(req.params.id, { status: nextStatus });
    return res.json({ success: true, data: db.sanitizeUser(user) });
  });

  router.patch('/admin/users/:id/status', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const target = db.getUserById(req.params.id);
    if (!target || !isPrivilegedForInstitution(req.user!, target.institutionId)) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }
    const { status } = req.body;
    const nextStatus = status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE';
    const user = db.updateUser(req.params.id, { status: nextStatus });
    return res.json({ success: true, data: db.sanitizeUser(user) });
  });

  router.get('/admin/reports', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const reports = db
      .getReports()
      .filter((r) => isPrivilegedForInstitution(req.user!, r.reporter?.institutionId));
    return res.json({ success: true, data: reports });
  });

  router.get('/reports', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const reports = db
      .getReports()
      .filter((r) => isPrivilegedForInstitution(req.user!, r.reporter?.institutionId));
    return res.json({ success: true, data: reports });
  });

  const handleReportUpdate = (req: AuthenticatedRequest, res: Response, forceResolved = false) => {
    const existing = db.getReports().find((r) => r.id === req.params.id);
    if (!existing || !isPrivilegedForInstitution(req.user!, existing.reporter?.institutionId)) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Report not found' } });
    }
    const {
      status = forceResolved ? 'RESOLVED' : undefined,
      adminNotes = forceResolved ? 'Issue reviewed and resolved by administration.' : undefined,
      action = forceResolved ? 'RESOLVED' : undefined,
    } = req.body || {};
    const nextStatus = status || existing.status;
    const isResolved = nextStatus === 'RESOLVED' || nextStatus === 'DISMISSED';
    const report = db.updateReport(req.params.id, {
      status: nextStatus,
      adminNotes,
      action,
      resolvedBy: isResolved ? req.user!.id : undefined,
      resolvedAt: isResolved ? new Date().toISOString() : undefined,
    });
    return res.json({ success: true, data: report });
  };

  router.patch('/admin/reports/:id', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => handleReportUpdate(req, res));
  router.patch('/reports/:id/resolve', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => handleReportUpdate(req, res, true));
  router.patch('/reports/:id', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => handleReportUpdate(req, res));

  const computeAnalytics = (actor: User) => {
    const isSuper = actor.role === 'ADMIN';
    const users = db.getUsers().filter((u) => isSuper || isSameInstitution(actor.institutionId, u.institutionId));
    const userIds = new Set(users.map((u) => u.id));
    const projects = db.getOpportunities().filter((p) => isSuper || isSameInstitution(actor.institutionId, p.institutionId));
    const requests = db.getRequests().filter((r) => isSuper || (userIds.has(r.senderId) && userIds.has(r.receiverId)));
    const events = db.getEvents();
    const reports = db.getReports().filter((r) => isSuper || userIds.has(r.reporterId));

    // Department distribution
    const deptCounts: Record<string, number> = {};
    users.forEach((u) => {
      deptCounts[u.department] = (deptCounts[u.department] || 0) + 1;
    });

    // Cross department collaborations
    const crossDeptRequests = requests.filter(
      (r) => r.status === 'ACCEPTED' && r.sender?.department !== r.receiver?.department
    ).length;

    const ratedUsers = users.filter((u) => (u.stats?.reviewCount || 0) > 0);
    return {
      totalUsers: users.length,
      totalStudents: users.filter((u) => u.role === 'STUDENT').length,
      verifiedUsers: users.filter((u) => u.verified).length,
      verifiedStudents: users.filter((u) => u.role === 'STUDENT' && u.verified).length,
      totalProjects: projects.length,
      activeProjects: projects.filter((p) => p.status === 'OPEN' || p.status === 'IN_PROGRESS' || p.status === 'RECRUITING').length,
      totalCollaborations: requests.filter((r) => r.status === 'ACCEPTED').length,
      collaborationsCompleted: requests.filter((r) => r.status === 'ACCEPTED').length,
      crossDepartmentCollaborations: crossDeptRequests,
      pendingReports: reports.filter((r) => r.status === 'PENDING').length,
      totalEvents: events.length,
      averageReputation:
        ratedUsers.length > 0
          ? Number(
              (
                ratedUsers.reduce((acc, curr) => acc + (curr.stats?.rating || 0), 0) /
                ratedUsers.length
              ).toFixed(1)
            )
          : null,
      departmentDistribution: Object.entries(deptCounts).map(([dept, count]) => ({
        name: dept,
        students: count,
      })),
      deptDistribution: Object.entries(deptCounts).map(([dept, count]) => ({
        department: dept,
        count,
      })),
      recentActivity: requests.slice(0, 8),
    };
  };

  router.get('/admin/analytics', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const analytics = computeAnalytics(req.user!);
    return res.json({ success: true, data: analytics });
  });

  router.get('/admin/stats', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const stats = computeAnalytics(req.user!);
    return res.json({ success: true, data: stats });
  });

  router.post('/admin/reset-data', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    if (process.env.NODE_ENV === 'production') {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Not found.' } });
    }
    db.resetSeed();
    return res.json({ success: true, message: 'Database reset to initial production demonstration dataset.' });
  });

  // ==========================================
  // FILE / CLOUDINARY UPLOADS (Section 4 & Storage)
  // ==========================================
  router.post('/upload', authenticate, (req: AuthenticatedRequest, res) => {
    const { name, dataUri, category } = req.body;
    if (!dataUri || typeof dataUri !== 'string' || !dataUri.startsWith('data:')) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Valid base64 data URI content required.' },
      });
    }

    // Determine payload size (base64 string size * 0.75 roughly equals bytes)
    const base64Part = dataUri.includes(',') ? dataUri.split(',')[1] : '';
    const sizeInBytes = base64Part.length * 0.75;
    const sizeInMB = sizeInBytes / (1024 * 1024);

    const fileType = getMimeTypeFromBase64(dataUri);
    const fileNameLower = (typeof name === 'string' ? name : '').toLowerCase();
    const blockedExtensions = ['.exe', '.sh', '.bat', '.cmd', '.js', '.mjs', '.html', '.htm', '.svg', '.php', '.ps1'];
    if (blockedExtensions.some((ext) => fileNameLower.endsWith(ext))) {
      return res.status(400).json({ success: false, error: { code: 'BLOCKED_FILE_TYPE', message: 'Executable or active script files are not allowed.' } });
    }

    // File limit validations
    if (category === 'avatar') {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(fileType)) {
        return res.status(400).json({ success: false, error: { code: 'INVALID_FILE_TYPE', message: 'Profile photos must be JPG, PNG, or WEBP.' } });
      }
      if (sizeInMB > 5) return res.status(400).json({ success: false, error: { code: 'FILE_TOO_LARGE', message: 'Profile photos max 5MB.' } });
    } else if (category === 'resume') {
      if (fileType !== 'application/pdf') {
        return res.status(400).json({ success: false, error: { code: 'INVALID_FILE_TYPE', message: 'Resumes must be PDF.' } });
      }
      if (sizeInMB > 5) return res.status(400).json({ success: false, error: { code: 'FILE_TOO_LARGE', message: 'Resumes max 5MB.' } });
    } else if (category === 'certificate') {
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(fileType)) {
        return res.status(400).json({ success: false, error: { code: 'INVALID_FILE_TYPE', message: 'Certificates must be PDF, JPG, or PNG.' } });
      }
      if (sizeInMB > 5) return res.status(400).json({ success: false, error: { code: 'FILE_TOO_LARGE', message: 'Certificates max 5MB.' } });
    } else {
      // General/Chat attachments
      if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(fileType)) {
        return res.status(400).json({ success: false, error: { code: 'INVALID_FILE_TYPE', message: 'Attachments must be PDF, JPG, PNG, or WEBP.' } });
      }
      if (sizeInMB > 10) return res.status(400).json({ success: false, error: { code: 'FILE_TOO_LARGE', message: 'Attachments max 10MB.' } });
    }

    return res.json({
      success: true,
      data: {
        url: dataUri,
        name: typeof name === 'string' && name.trim() ? name.trim().slice(0, 180) : 'file-upload',
        type: fileType,
      },
    });
  });

  // ==========================================
  // RESEARCH OPPORTUNITIES & APPLICATIONS
  // ==========================================
  router.use(createResearchRouter(socketManager));

  // ==========================================
  // OFFICIAL ANNOUNCEMENTS & CIRCULARS MODULE
  // ==========================================
  router.use('/announcements', createAnnouncementsRouter(socketManager));

  // ==========================================
  // DEPARTMENTS & INSTITUTION GOVERNANCE
  // ==========================================
  router.get('/departments', authenticate, (req: AuthenticatedRequest, res) => {
    const departments = db
      .getDepartments()
      .filter((d) => req.user!.role === 'ADMIN' || isSameInstitution(req.user!.institutionId, d.institutionId));
    return res.json({ success: true, data: departments });
  });

  router.post('/departments', authenticate, requireCollegeAdmin, (req: AuthenticatedRequest, res) => {
    const { name, code, headName, headEmail, studentCount, facultyCount } = req.body;
    if (!name || !code || !headName) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Department name, code, and head name are required.' },
      });
    }

    const newDept: DepartmentInfo = {
      id: `dept_${code.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      institutionId: normalizeInstitutionId(req.user!.institutionId),
      name: name.trim(),
      code: code.trim().toUpperCase(),
      headName: headName.trim(),
      headEmail: headEmail?.trim() || `${code.toLowerCase()}.head@rvce.edu.in`,
      studentCount: Number(studentCount) || 120,
      facultyCount: Number(facultyCount) || 10,
      activeProjects: 0,
      collaborationIndex: 75,
      topSkills: ['Interdisciplinary Research', 'Innovation'],
    };

    const created = db.createDepartment(newDept);
    return res.status(201).json({ success: true, data: created });
  });

  router.put('/departments/:id', authenticate, requireCollegeAdmin, (req: AuthenticatedRequest, res) => {
    const existing = db.getDepartments().find((d) => d.id === req.params.id);
    if (!existing || !isPrivilegedForInstitution(req.user!, existing.institutionId)) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Department not found.' },
      });
    }
    const allowedDeptFields = ['name', 'code', 'headName', 'headEmail', 'studentCount', 'facultyCount', 'activeProjects', 'collaborationIndex', 'topSkills'];
    const updates: Record<string, any> = {};
    for (const field of allowedDeptFields) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }
    const updated = db.updateDepartment(req.params.id, updates);
    return res.json({ success: true, data: updated });
  });

  router.get('/institution/metrics', authenticate, requireCollegeAdmin, (req: AuthenticatedRequest, res) => {
    const metrics = db.getInstitutionMetrics();
    return res.json({ success: true, data: metrics });
  });

  router.get('/institution/faculty', authenticate, (req: AuthenticatedRequest, res) => {
    const faculty = db
      .getUsers()
      .filter(
        (u) =>
          (u.role === 'FACULTY' || u.role === 'PROFESSOR') &&
          isSameInstitution(req.user!.institutionId, u.institutionId)
      )
      .map((u) => db.sanitizeUser(u));
    return res.json({ success: true, data: faculty });
  });

  router.get('/institution/students', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const { department, verified, year } = req.query;
    let students = db
      .getUsers()
      .filter(
        (u) => u.role === 'STUDENT' && isSameInstitution(req.user!.institutionId, u.institutionId)
      );

    if (department) {
      students = students.filter((s) => s.department.toLowerCase() === (department as string).toLowerCase());
    }
    if (year) {
      students = students.filter((s) => s.year?.toString() === year);
    }
    if (verified !== undefined) {
      const isV = verified === 'true';
      students = students.filter((s) => s.verified === isV);
    }

    const safeStudents = students.map((s) => db.sanitizeUser(s));
    return res.json({ success: true, data: safeStudents });
  });

  router.patch('/institution/verify-user/:id', authenticate, requireCollegeAdmin, (req: AuthenticatedRequest, res) => {
    const { verified, verificationStatus = 'VERIFIED' } = req.body;
    const target = db.getUserById(req.params.id);
    if (!target || target.role !== 'STUDENT' || normalizeInstitutionId(target.institutionId) !== normalizeInstitutionId(req.user?.institutionId)) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'User not found.' },
      });
    }

    const updated = db.updateUser(req.params.id, {
      verified: verified !== undefined ? Boolean(verified) : true,
      verificationStatus: verificationStatus as any,
    });

    return res.json({ success: true, data: { id: target.id, verified: updated?.verified, verificationStatus: updated?.verificationStatus } });
  });

  // ==========================================
  // STUDENT DISCOVERY & SMART MATCHING
  // ==========================================
  router.get('/student/smart-discovery', authenticate, requireStudent, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const rankedMatches = getRankedMatches(user.id);
    const opportunities = db.getResearchOpportunities({ status: 'OPEN' }).slice(0, 3);
    const announcements = db.getAnnouncements('STUDENT').slice(0, 3);
    const trendingProjects = db.getOpportunities().filter((p) => p.status === 'RECRUITING').slice(0, 4);

    return res.json({
      success: true,
      data: {
        recommendedPeers: rankedMatches.slice(0, 6),
        researchOpportunities: opportunities,
        announcements,
        trendingProjects,
      },
    });
  });

  router.use(createCounsellingRouter(socketManager));

  return router;
}

