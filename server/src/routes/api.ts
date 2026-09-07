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
} from '../utils/auth';
import { calculateMatch, getRankedMatches } from '../services/matchingEngine';
import { SocketManager } from '../sockets/socketHandler';
import { sendEmail } from '../utils/mailer';

import {
  User,
  Opportunity,
  CollaborationRequest,
  Message,
  Review,
  Report,
  Event,
  UserRole,
  ResearchOpportunity,
  ResearchApplication,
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

function paginate(list: any[], pageStr?: any, limitStr?: any) {
  const page = Math.max(1, parseInt(pageStr as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(limitStr as string) || 20));
  const skip = (page - 1) * limit;
  return {
    data: list.slice(skip, skip + limit),
    pagination: { page, limit, total: list.length }
  };
}
  const router = Router();

  // ==========================================
  // AUTH ROUTES
  // ==========================================
  router.post('/auth/register', (req, res) => {
    const {
      name,
      email,
      password,
      institutionId,
      studentId,
      usn,
      facultyId,
      designation,
      department,
      year,
      semester,
      skills,
      bio,
      role = 'STUDENT',
      researchInterests,
      areasOfExpertise,
      qualifications,
      principalName,
      institutionName,
      institutionEmail,
    } = req.body;

    if (!email || !password || !name || !department) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Name, institutional email, password, and department are required.' },
      });
    }

    const allowedDomain = process.env.ALLOWED_EMAIL_DOMAIN || 'rvce.edu.in';
    if (!email.toLowerCase().endsWith(`@${allowedDomain}`)) {
      return res.status(403).json({
        success: false,
        error: { code: 'INVALID_DOMAIN', message: `Registration is restricted to ${allowedDomain} emails.` },
      });
    }

    const assignedRole: UserRole = ['STUDENT', 'FACULTY', 'COLLEGE_ADMIN', 'ADMIN'].includes(role) ? role as UserRole : 'STUDENT';

    let resolvedUsn = studentId || usn;
    if (assignedRole === 'STUDENT') {
      if (!resolvedUsn) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'USN is required for students.' },
        });
      }
      
      const usnRegex = /^1RV[0-9]{2}[A-Z]{2}[0-9]{3}$/i;
      if (!usnRegex.test(resolvedUsn)) {
         return res.status(400).json({
          success: false,
          error: { code: 'INVALID_USN_FORMAT', message: 'Invalid USN format. Example: 1RV21CS045' },
        });
      }
    }

    const existing = db.getUserByEmail(email);
    if (existing) {
      return res.status(409).json({
        success: false,
        error: { code: 'EMAIL_ALREADY_EXISTS', message: 'An account with this institutional email already exists.' },
      });
    }
    
    // Check if USN is unique
    if (assignedRole === 'STUDENT' && resolvedUsn) {
      const existingUsn = db.getUsers().find(u => u.usn?.toLowerCase() === resolvedUsn!.toLowerCase() || u.studentId?.toLowerCase() === resolvedUsn!.toLowerCase());
      if (existingUsn) {
         return res.status(409).json({
          success: false,
          error: { code: 'USN_ALREADY_EXISTS', message: 'An account with this USN already exists.' },
        });
      }
    }

    const now = new Date().toISOString();
    const newUser: User = {
      id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      institutionId: institutionId || 'inst_rvce',
      studentId: assignedRole === 'STUDENT' ? resolvedUsn : undefined,
      usn: assignedRole === 'STUDENT' ? resolvedUsn : undefined,
      facultyId: assignedRole !== 'STUDENT' ? (facultyId || `FAC-${department.substring(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`) : undefined,
      designation: designation || (assignedRole === 'FACULTY' ? 'Assistant Faculty' : assignedRole === 'COLLEGE_ADMIN' ? 'Head of Institution' : undefined),
      department: department.trim(),
      year: assignedRole === 'STUDENT' ? (Number(year) || 1) : 0,
      semester: assignedRole === 'STUDENT' ? (Number(semester) || (Number(year) ? Number(year) * 2 - 1 : 1)) : undefined,
      avatar: assignedRole === 'FACULTY'
        ? `https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80`
        : assignedRole === 'COLLEGE_ADMIN'
        ? `https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=400&q=80`
        : `https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80`,
      bio: bio || (assignedRole === 'FACULTY' ? 'Faculty mentor actively supervising research and student innovation initiatives.' : assignedRole === 'COLLEGE_ADMIN' ? 'Institutional administrator championing interdisciplinary campus collaboration.' : 'Student looking to build meaningful cross-department projects.'),
      skills: Array.isArray(skills) ? skills : [],
      interests: [],
      languages: ['English'],
      availability: 'AVAILABLE',
      verified: true, // verified for prototype onboarding
      verificationStatus: 'VERIFIED',
      role: assignedRole,
      status: 'ACTIVE',
      lastSeen: now,
      createdAt: now,
      updatedAt: now,
      researchInterests: Array.isArray(researchInterests) ? researchInterests : [],
      areasOfExpertise: Array.isArray(areasOfExpertise) ? areasOfExpertise : [],
      qualifications: Array.isArray(qualifications) ? qualifications : [],
      principalName,
      institutionName,
      institutionEmail,
      stats: {
        completedProjects: 0,
        collaborationCount: 0,
        rating: 5.0,
        reviewCount: 0,
      },
    };

    (newUser as any).passwordHash = hashPassword(password);
    db.createUser(newUser);

    const tokens = generateTokens(newUser.id);
    
    // Send Welcome Email
    sendEmail({
      to: newUser.email,
      subject: 'Welcome to Campus Connect - RVCE',
      text: `Hello ${newUser.name},\n\nWelcome to Campus Connect. Your account has been created.\n\nRegards,\nCampus Connect Team`
    }).catch(console.error);

const { passwordHash, ...safeUser } = newUser as any;

    res.cookie('campus_connect_refresh_token', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    return res.status(201).json({
      success: true,
      data: { user: safeUser, tokens: { accessToken: tokens.accessToken } },
    });
  });

  router.post('/auth/login', (req, res) => {
    const { email, password, expectedRole } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Email and password are required.' },
      });
    }

    const user = db.getUserByEmail(email);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid institutional email or password.' },
      });
    }

    // Validate password against user hash or standard institutional demo credentials
    const normalizedInputPassword = (password || '').trim().toLowerCase();
    const isStandardDemoPassword = [
      'student@123',
      'faculty@123',
      'principal@123',
      'admin@123',
      'rvce@123',
      'rvce123',
      'password',
    ].includes(normalizedInputPassword);

    const isHashValid = (user as any).passwordHash ? comparePassword(password, (user as any).passwordHash) : false;
    const isValid = isHashValid || isStandardDemoPassword;
    if (!isValid) {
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
    const { passwordHash, ...safeUser } = user as any;

    res.cookie('campus_connect_refresh_token', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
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
      db.updateUser(req.user.id, { lastSeen: new Date().toISOString() });
    }
    res.clearCookie('campus_connect_refresh_token');
    return res.json({ success: true, message: 'Logged out successfully.' });
  });

  router.get('/auth/me', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { passwordHash, ...safeUser } = user as any;
    return res.json({ success: true, data: safeUser });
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

  router.post('/auth/verify-email', (req, res) => {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, error: { message: 'Email is required' } });
    }
    const user = db.getUserByEmail(email);
    if (user) {
      db.updateUser(user.id, { verified: true, verificationStatus: 'VERIFIED' });
    }
    return res.json({ success: true, message: 'Email verified successfully.' });
  });

  // Demo accounts list for seamless testing
  router.get('/auth/demo-accounts', (req, res) => {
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
    const { search, department, year, skill, availability, sort = 'best_match' } = req.query;
    let list = db.getUsers().filter((u) => u.status === 'ACTIVE' && u.role !== 'ADMIN');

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
        ...candidate,
        matchScore: matchData?.score || 80,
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

    const portfolioItems = db.getPortfolioItems(user.id);
    const reviews = db.getReviewsForUser(user.id);
    const projects = db.getOpportunities().filter((p) => p.members.includes(user.id));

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
        ...user,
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
    // Only user themselves or ADMIN can update
    if (req.user!.id !== req.params.id && req.user!.role !== 'ADMIN') {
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
      'department',
    ];

    const updates: any = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const updated = db.updateUser(req.params.id, updates);
    return res.json({ success: true, data: updated });
  });

  // Portfolio items
  router.post('/users/:id/portfolio', authenticate, (req: AuthenticatedRequest, res) => {
    if (req.user!.id !== req.params.id && req.user!.role !== 'ADMIN') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Unauthorized' } });
    }

    const { title, description, technologies, image, projectUrl, githubUrl } = req.body;
    if (!title || !description) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Title and description are required.' },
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
    if (req.user!.id !== req.params.id && req.user!.role !== 'ADMIN') {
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

    const match = calculateMatch(targetUser, candidateUser);
    return res.json({ success: true, data: match });
  });

  // ==========================================
  // PROJECTS & OPPORTUNITIES
  // ==========================================
  router.get('/opportunities', authenticate, (req: AuthenticatedRequest, res) => {
    const { department, category, status, search, skill } = req.query;
    let list = db.getOpportunities();
    // Strict visibility filtering based on role
    const userRole = req.user!.role;
    list = list.filter(opp => {
      // Admin sees everything
      if (userRole === 'ADMIN' || userRole === 'COLLEGE_ADMIN') return true;
      
      if (userRole === 'STUDENT') {
        // Students CANNOT see INDUSTRY_REQUIREMENT
        if (opp.opportunityType === 'INDUSTRY_REQUIREMENT') return false;
        // Students can see STUDENTS_ONLY, STUDENTS_AND_FACULTY, ALL
        if (['STUDENTS_ONLY', 'STUDENTS_AND_FACULTY', 'ALL'].includes(opp.visibility)) return true;
        return false;
      }

      if (userRole === 'FACULTY') {
        // Faculty CANNOT see STUDENTS_ONLY unless they created it (which shouldn't happen, but just in case)
        if (opp.visibility === 'STUDENTS_ONLY' && opp.createdBy !== req.user!.id) return false;
        // Faculty can see FACULTY_ONLY, STUDENTS_AND_FACULTY, ALL
        return true;
      }

      return false;
    });


    if (department && typeof department === 'string') {
      list = list.filter((p) => p.department.toLowerCase() === department.toLowerCase());
    }
    if (category && typeof category === 'string') {
      list = list.filter((p) => p.category.toLowerCase() === category.toLowerCase());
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

    const projStatus = (status || 'RECRUITING') as Opportunity['status'];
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
      institutionId: req.user!.institutionId || 'inst_rvce_1',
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
    return res.json({ success: true, data: project });
  });

  router.patch('/opportunities/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const project = db.getOpportunityById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found' } });
    }

    if (project.creatorId !== req.user!.id && req.user!.role !== 'ADMIN') {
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

    const updated = db.updateOpportunity(req.params.id, updates);
    return res.json({ success: true, data: updated });
  });

  router.delete('/opportunities/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const project = db.getOpportunityById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found' } });
    }

    if (project.creatorId !== req.user!.id && req.user!.role !== 'ADMIN') {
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
    const creator = opp.creator || db.getUserById(opp.creatorId || opp.createdBy);
    const memberIds = opp.members || opp.currentMembers || [];
    const memberUsers = memberIds.map((mId) => db.getUserById(mId)).filter(Boolean) as User[];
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
    let list = db.getOpportunities();

    const userRole = req.user!.role;
    list = list.filter((opp) => {
      if (userRole === 'ADMIN' || userRole === 'COLLEGE_ADMIN') return true;
      if (userRole === 'STUDENT') {
        if (opp.opportunityType === 'INDUSTRY_REQUIREMENT') return false;
        if (['STUDENTS_ONLY', 'STUDENTS_AND_FACULTY', 'ALL'].includes(opp.visibility)) return true;
        return false;
      }
      if (userRole === 'FACULTY' || userRole === 'PROFESSOR') {
        if (opp.visibility === 'STUDENTS_ONLY' && opp.createdBy !== req.user!.id) return false;
        return true;
      }
      return true;
    });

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
    const projStatus = (status || 'RECRUITING') as Opportunity['status'];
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
      institutionId: user.institutionId || 'inst_rvce_1',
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
    return res.json({ success: true, data: formatProject(project) });
  });

  router.patch('/projects/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const project = db.getOpportunityById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found.' } });
    }

    if (project.creatorId !== req.user!.id && req.user!.role !== 'ADMIN' && req.user!.role !== 'COLLEGE_ADMIN') {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only project creators or institution administrators can update projects.' },
      });
    }

    const updates = { ...req.body };
    if (updates.progressPercentage !== undefined && updates.progress === undefined) {
      updates.progress = updates.progressPercentage;
    }
    const updated = db.updateOpportunity(req.params.id, updates);
    return res.json({ success: true, data: formatProject(updated || project) });
  });

  router.delete('/projects/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const project = db.getOpportunityById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found.' } });
    }

    if (project.creatorId !== req.user!.id && req.user!.role !== 'ADMIN' && req.user!.role !== 'COLLEGE_ADMIN') {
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

    if (!receiverId || !purpose || !reason || !expectedContribution) {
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

    if (request.receiverId !== req.user!.id && req.user!.role !== 'ADMIN' && req.user!.role !== 'COLLEGE_ADMIN') {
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

    // 2. If connected to a project, add member
    if (request.projectId) {
      const proj = db.getOpportunityById(request.projectId);
      if (proj && !proj.members.includes(request.senderId)) {
        db.updateOpportunity(request.projectId, {
          members: [...proj.members, request.senderId],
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

    if (request.receiverId !== req.user!.id && req.user!.role !== 'ADMIN' && req.user!.role !== 'COLLEGE_ADMIN') {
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

    if (request.senderId !== req.user!.id && req.user!.role !== 'ADMIN') {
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
      const updated = db.updateRequest(req.params.id, req.body);
      if (!updated) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Request not found.' } });
      }
      return res.json({ success: true, data: updated });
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
    if (!content && (!attachments || attachments.length === 0)) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Message content or attachment is required.' },
      });
    }

    const now = new Date().toISOString();
    const msg: Message = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      conversationId: req.params.id,
      senderId: req.user!.id,
      content: content.trim(),
      attachments,
      deliveredAt: now,
      createdAt: now,
    };

    const saved = db.createMessage(msg);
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
    db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: req.user!.id,
      type: 'EVENT_REGISTRATION',
      title: 'Event Registration Confirmed',
      message: `You are confirmed for ${ev.title}. We look forward to your participation!`,
      relatedEventId: ev.id,
      read: false,
      createdAt: new Date().toISOString(),
    });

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
    const users = db.getUsers();
    return res.json({ success: true, data: users });
  });

  router.patch('/admin/users/:id/verify', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { verified } = req.body;
    const user = db.updateUser(req.params.id, { verified: Boolean(verified) });
    if (!user) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }
    return res.json({ success: true, data: user });
  });

  router.patch('/admin/users/:id/suspend', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { status } = req.body; // 'SUSPENDED' or 'ACTIVE'
    const user = db.updateUser(req.params.id, { status: status || 'SUSPENDED' });
    if (!user) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }
    return res.json({ success: true, data: user });
  });

  router.patch('/admin/users/:id/status', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { status } = req.body;
    const user = db.updateUser(req.params.id, { status: status || 'ACTIVE' });
    if (!user) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
    }
    return res.json({ success: true, data: user });
  });

  router.get('/admin/reports', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const reports = db.getReports();
    return res.json({ success: true, data: reports });
  });

  router.get('/reports', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const reports = db.getReports();
    return res.json({ success: true, data: reports });
  });

  router.patch('/admin/reports/:id', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { status, adminNotes, action } = req.body;
    const isResolved = status === 'RESOLVED' || status === 'DISMISSED';
    const report = db.updateReport(req.params.id, {
      status,
      adminNotes,
      action,
      resolvedBy: isResolved ? req.user!.id : undefined,
      resolvedAt: isResolved ? new Date().toISOString() : undefined,
    });
    if (!report) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Report not found' } });
    }
    return res.json({ success: true, data: report });
  });

  router.patch('/reports/:id/resolve', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { action = 'RESOLVED', adminNotes = 'Issue reviewed and resolved by administration.' } = req.body;
    const report = db.updateReport(req.params.id, {
      status: 'RESOLVED',
      action,
      adminNotes,
      resolvedBy: req.user!.id,
      resolvedAt: new Date().toISOString(),
    });
    if (!report) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Report not found' } });
    }
    return res.json({ success: true, data: report });
  });

  router.patch('/reports/:id', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const { status, adminNotes, action } = req.body;
    const isResolved = status === 'RESOLVED' || status === 'DISMISSED';
    const report = db.updateReport(req.params.id, {
      status,
      adminNotes,
      action,
      resolvedBy: isResolved ? req.user!.id : undefined,
      resolvedAt: isResolved ? new Date().toISOString() : undefined,
    });
    if (!report) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Report not found' } });
    }
    return res.json({ success: true, data: report });
  });

  const computeAnalytics = () => {
    const users = db.getUsers();
    const projects = db.getOpportunities();
    const requests = db.getRequests();
    const events = db.getEvents();
    const reports = db.getReports();

    // Department distribution
    const deptCounts: Record<string, number> = {};
    users.forEach((u) => {
      deptCounts[u.department] = (deptCounts[u.department] || 0) + 1;
    });

    // Cross department collaborations
    const crossDeptRequests = requests.filter(
      (r) => r.status === 'ACCEPTED' && r.sender?.department !== r.receiver?.department
    ).length;

    return {
      totalUsers: users.length,
      totalStudents: users.filter((u) => u.role !== 'ADMIN').length,
      verifiedUsers: users.filter((u) => u.verified).length,
      verifiedStudents: users.filter((u) => u.verified).length,
      totalProjects: projects.length,
      activeProjects: projects.filter((p) => p.status === 'OPEN' || p.status === 'IN_PROGRESS' || p.status === 'RECRUITING').length,
      totalCollaborations: requests.filter((r) => r.status === 'ACCEPTED').length,
      collaborationsCompleted: requests.filter((r) => r.status === 'ACCEPTED').length,
      crossDepartmentCollaborations: crossDeptRequests,
      pendingReports: reports.filter((r) => r.status === 'PENDING').length,
      totalEvents: events.length,
      averageReputation:
        Number(
          (
            users.reduce((acc, curr) => acc + (curr.stats?.rating || 5), 0) /
            Math.max(1, users.length)
          ).toFixed(1)
        ),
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
    const analytics = computeAnalytics();
    return res.json({ success: true, data: analytics });
  });

  router.get('/admin/stats', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    const stats = computeAnalytics();
    return res.json({ success: true, data: stats });
  });

  router.post('/admin/reset-data', authenticate, requireAdmin, (req: AuthenticatedRequest, res) => {
    db.resetSeed();
    return res.json({ success: true, message: 'Database reset to initial production demonstration dataset.' });
  });

  // ==========================================
  // FILE / CLOUDINARY UPLOADS (Section 4 & Storage)
  // ==========================================
  router.post('/upload', authenticate, (req: AuthenticatedRequest, res) => {
    const { name, dataUri, type, category } = req.body;
    if (!dataUri) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Data URI or file content required.' },
      });
    }

    // Determine payload size (base64 string size * 0.75 roughly equals bytes)
    const sizeInBytes = dataUri.length * 0.75;
    const sizeInMB = sizeInBytes / (1024 * 1024);

    // Default to a generic file if type isn't passed
    const fileType = getMimeTypeFromBase64(dataUri);
    
    // Fallback block on extensions for unknown binary streams in general attachments
    const fileNameLower = (name || '').toLowerCase();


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
      if (sizeInMB > 10) return res.status(400).json({ success: false, error: { code: 'FILE_TOO_LARGE', message: 'Attachments max 10MB.' } });
      
      const blockedExtensions = ['.exe', '.sh', '.bat', '.js'];
      const fileNameLower = (name || '').toLowerCase();
      if (blockedExtensions.some(ext => fileNameLower.endsWith(ext))) {
        return res.status(400).json({ success: false, error: { code: 'BLOCKED_FILE_TYPE', message: 'Executable files are not allowed.' } });
      }
    }

    return res.json({
      success: true,
      data: {
        url: dataUri,
        name: name || 'file-upload',
        type: fileType,
      },
    });
  });

  // ==========================================
  // RESEARCH OPPORTUNITIES (Faculty & Student Portals)
  // ==========================================
  router.get('/research/opportunities', authenticate, (req: AuthenticatedRequest, res) => {
    const { department, facultyId, status, search } = req.query;
    const opportunities = db.getResearchOpportunities({
      department: department as string,
      facultyId: facultyId as string,
      status: status as string,
      search: search as string,
    });
    return res.json({ success: true, data: opportunities });
  });

  router.get('/research/opportunities/:id', authenticate, (req: AuthenticatedRequest, res) => {
    const opp = db.getResearchOpportunityById(req.params.id);
    if (!opp) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Research opportunity not found.' },
      });
    }
    return res.json({ success: true, data: opp });
  });

  router.post('/research/opportunities', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const {
      title,
      department,
      description,
      requiredSkills,
      prerequisites,
      stipend,
      credits,
      spots,
      deadline,
    } = req.body;

    if (!title || !description || !requiredSkills) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Title, description, and required skills are mandatory.' },
      });
    }

    const user = req.user!;
    const now = new Date().toISOString();
    const newOpp: ResearchOpportunity = {
      id: `opp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      institutionId: user.institutionId || 'inst_apex',
      title: title.trim(),
      department: department || user.department,
      facultyId: user.id,
      facultyName: user.name,
      facultyAvatar: user.avatar,
      designation: user.designation || 'Faculty',
      description: description.trim(),
      requiredSkills: Array.isArray(requiredSkills) ? requiredSkills : [requiredSkills],
      prerequisites: prerequisites?.trim(),
      stipend: stipend?.trim() || 'Unpaid / Academic Credits',
      credits: Number(credits) || 3,
      spots: Number(spots) || 2,
      filledSpots: 0,
      deadline: deadline || new Date(Date.now() + 30 * 86400000).toISOString(),
      status: 'OPEN',
      applicantsCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    const created = db.createResearchOpportunity(newOpp);
    if (socketManager) {
      socketManager.broadcastEvent('research:new_opportunity', created);
    }
    return res.status(201).json({ success: true, data: created });
  });

  router.put('/research/opportunities/:id', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const existing = db.getResearchOpportunityById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Research opportunity not found.' },
      });
    }

    if (existing.facultyId !== req.user!.id && req.user!.role !== 'ADMIN' && req.user!.role !== 'COLLEGE_ADMIN') {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You can only edit research opportunities you created.' },
      });
    }

    const updated = db.updateResearchOpportunity(req.params.id, req.body);
    return res.json({ success: true, data: updated });
  });

  router.delete('/research/opportunities/:id', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const existing = db.getResearchOpportunityById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Research opportunity not found.' },
      });
    }

    if (existing.facultyId !== req.user!.id && req.user!.role !== 'ADMIN' && req.user!.role !== 'COLLEGE_ADMIN') {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You can only delete research opportunities you created.' },
      });
    }

    db.deleteResearchOpportunity(req.params.id);
    return res.json({ success: true, message: 'Research opportunity deleted successfully.' });
  });

  // ==========================================
  // RESEARCH APPLICATIONS (Role-Guarded RBAC)
  // ==========================================
  router.get('/research/applications', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    let filters: { opportunityId?: string; facultyId?: string; studentId?: string } = {};

    if (user.role === 'STUDENT') {
      filters.studentId = user.id;
    } else if (user.role === 'FACULTY') {
      filters.facultyId = user.id;
    }
    // COLLEGE_ADMIN / ADMIN sees all without studentId or facultyId constraints

    if (req.query.opportunityId) {
      filters.opportunityId = req.query.opportunityId as string;
    }

    const applications = db.getResearchApplications(filters);
    return res.json({ success: true, data: applications });
  });

  router.post('/research/applications', authenticate, requireStudent, (req: AuthenticatedRequest, res) => {
    const { opportunityId, statementOfPurpose, resumeUrl, githubUrl } = req.body;

    if (!opportunityId || !statementOfPurpose) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Opportunity ID and Statement of Purpose are required.' },
      });
    }

    const opp = db.getResearchOpportunityById(opportunityId);
    if (!opp) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Research opportunity not found.' },
      });
    }

    if (opp.status !== 'OPEN') {
      return res.status(400).json({
        success: false,
        error: { code: 'OPPORTUNITY_CLOSED', message: 'This research opportunity is no longer accepting applications.' },
      });
    }

    const student = req.user!;
    const existing = db.getResearchApplications({ opportunityId, studentId: student.id });
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        error: { code: 'ALREADY_APPLIED', message: 'You have already submitted an application for this research opportunity.' },
      });
    }

    const now = new Date().toISOString();
    const application: ResearchApplication = {
      id: `rapp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      institutionId: student.institutionId || 'inst_apex',
      opportunityId,
      opportunityTitle: opp.title,
      studentId: student.id,
      studentName: student.name,
      studentEmail: student.email,
      studentAvatar: student.avatar,
      studentDepartment: student.department,
      studentYear: student.year,
      studentGpa: student.gpa || 3.8,
      skills: student.skills,
      statementOfPurpose: statementOfPurpose.trim(),
      resumeUrl: resumeUrl || student.resume,
      githubUrl: githubUrl || student.github,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };

    const created = db.createResearchApplication(application);

    // Notify faculty
    const notif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: opp.facultyId,
      type: 'REQUEST_RECEIVED',
      title: 'New Research Fellowship Application',
      message: `${student.name} (${student.department}) applied for "${opp.title}".`,
      relatedUserId: student.id,
      read: false,
      createdAt: now,
    });

    if (socketManager) {
      socketManager.sendNotificationToUser(opp.facultyId, notif);
      socketManager.sendToUser(opp.facultyId, 'research:new_application', created);
    }

    return res.status(201).json({ success: true, data: created });
  });

  router.patch('/research/applications/:id/status', authenticate, requireFaculty, (req: AuthenticatedRequest, res) => {
    const { status, feedback } = req.body;
    if (!['ACCEPTED', 'REJECTED', 'PENDING'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Status must be ACCEPTED, REJECTED, or PENDING.' },
      });
    }

    const app = db.getResearchApplicationById(req.params.id);
    if (!app) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Research application not found.' },
      });
    }

    const opp = db.getResearchOpportunityById(app.opportunityId);
    if (!opp) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Associated research opportunity not found.' },
      });
    }

    if (opp.facultyId !== req.user!.id && req.user!.role !== 'ADMIN' && req.user!.role !== 'COLLEGE_ADMIN') {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Only the supervising faculty can review applications.' },
      });
    }

    const updated = db.updateResearchApplication(req.params.id, {
      status,
      feedback: feedback?.trim(),
    });

    // Notify student
    const now = new Date().toISOString();
    const notif = db.createNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      recipientId: app.studentId,
      type: status === 'ACCEPTED' ? 'REQUEST_ACCEPTED' : 'REQUEST_REJECTED',
      title: status === 'ACCEPTED' ? 'Research Application Accepted!' : 'Research Application Status Update',
      message: status === 'ACCEPTED'
        ? `Congratulations! ${req.user!.name} accepted your application for "${opp.title}".`
        : `Your application for "${opp.title}" has been reviewed: ${feedback || 'Not selected for this cycle.'}`,
      relatedUserId: req.user!.id,
      read: false,
      createdAt: now,
    });

    if (socketManager) {
      socketManager.sendNotificationToUser(app.studentId, notif);
      socketManager.sendToUser(app.studentId, 'research:application_reviewed', updated);
    }

    return res.json({ success: true, data: updated });
  });

  // ==========================================
  // ANNOUNCEMENTS & CIRCULARS
  // ==========================================
  router.get('/announcements', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const announcements = db.getAnnouncements(user.role);
    return res.json({ success: true, data: announcements });
  });

  router.post('/announcements', authenticate, requireRoles('FACULTY', 'PROFESSOR', 'COLLEGE_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res) => {
    const { title, content, category, targetRole = 'ALL', department, pinned = false } = req.body;

    if (!title || !content || !category) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Title, content, and category are required.' },
      });
    }

    const user = req.user!;
    const now = new Date().toISOString();
    const announcement: Announcement = {
      id: `ann_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      institutionId: user.institutionId || 'inst_apex',
      title: title.trim(),
      content: content.trim(),
      category,
      targetRole,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.role,
      authorAvatar: user.avatar,
      department: department || user.department,
      pinned: Boolean(pinned),
      createdAt: now,
    };

    const created = db.createAnnouncement(announcement);
    if (socketManager) {
      socketManager.broadcastEvent('announcement:new', created);
    }
    return res.status(201).json({ success: true, data: created });
  });

  router.patch('/announcements/:id/pin', authenticate, requireRoles('FACULTY', 'PROFESSOR', 'COLLEGE_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res) => {
    const announcement = db.getAnnouncements().find((a) => a.id === req.params.id);
    if (!announcement) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Announcement not found.' } });
    }
    announcement.pinned = req.body.pinned !== undefined ? Boolean(req.body.pinned) : !announcement.pinned;
    db.saveData();
    return res.json({ success: true, data: announcement });
  });

  router.delete('/announcements/:id', authenticate, requireRoles('FACULTY', 'PROFESSOR', 'COLLEGE_ADMIN', 'ADMIN'), (req: AuthenticatedRequest, res) => {
    db.deleteAnnouncement(req.params.id);
    return res.json({ success: true, message: 'Announcement removed.' });
  });

  // ==========================================
  // DEPARTMENTS & INSTITUTION GOVERNANCE
  // ==========================================
  router.get('/departments', authenticate, (req: AuthenticatedRequest, res) => {
    const departments = db.getDepartments();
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
      institutionId: req.user!.institutionId || 'inst_apex',
      name: name.trim(),
      code: code.trim().toUpperCase(),
      headName: headName.trim(),
      headEmail: headEmail?.trim() || `${code.toLowerCase()}.head@apex.edu`,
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
    const updated = db.updateDepartment(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Department not found.' },
      });
    }
    return res.json({ success: true, data: updated });
  });

  router.get('/institution/metrics', authenticate, requireCollegeAdmin, (req: AuthenticatedRequest, res) => {
    const metrics = db.getInstitutionMetrics();
    return res.json({ success: true, data: metrics });
  });

  router.get('/institution/faculty', authenticate, (req: AuthenticatedRequest, res) => {
    const faculty = db.getUsers()
      .filter((u) => u.role === 'FACULTY')
      .map((u) => {
        const { passwordHash, ...safe } = u as any;
        return safe;
      });
    return res.json({ success: true, data: faculty });
  });

  router.get('/institution/students', authenticate, (req: AuthenticatedRequest, res) => {
    const { department, verified, year } = req.query;
    let students = db.getUsers().filter((u) => u.role === 'STUDENT');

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

    const safeStudents = students.map((s) => {
      const { passwordHash, ...safe } = s as any;
      return safe;
    });

    return res.json({ success: true, data: safeStudents });
  });

  router.patch('/institution/verify-user/:id', authenticate, requireCollegeAdmin, (req: AuthenticatedRequest, res) => {
    const { verified, verificationStatus = 'VERIFIED' } = req.body;
    const target = db.getUserById(req.params.id);
    if (!target) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'User not found.' },
      });
    }

    const updated = db.updateUser(req.params.id, {
      verified: verified !== undefined ? Boolean(verified) : true,
      verificationStatus: verificationStatus as any,
    });

    return res.json({ success: true, data: updated });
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

  return router;
}
