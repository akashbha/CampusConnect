import jwt from 'jsonwebtoken';
import bcryptjs from 'bcryptjs';
import { Request, Response, NextFunction } from 'express';
import { db } from '../db/store';
import { User, AuthTokens, UserRole } from '../../../src/shared/types';

const requireSecret = (name: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET', developmentFallback: string) => {
  const configured = process.env[name];
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(name + ' must be set to at least 32 characters in production.');
  }
  return developmentFallback;
};

const ACCESS_SECRET = requireSecret('JWT_ACCESS_SECRET', 'campus_connect_access_jwt_secret_key_2026');
const REFRESH_SECRET = requireSecret('JWT_REFRESH_SECRET', 'campus_connect_refresh_jwt_secret_key_2026');
if (process.env.NODE_ENV === 'production' && ACCESS_SECRET === REFRESH_SECRET) {
  throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct values in production.');
}

export interface AuthenticatedRequest extends Request {
  user?: User;
}

export function hashPassword(password: string): string {
  return bcryptjs.hashSync(password, 10);
}

export function comparePassword(password: string, hash: string): boolean {
  return bcryptjs.compareSync(password, hash);
}

export async function comparePasswordAsync(password: string, hash: string): Promise<boolean> {
  return bcryptjs.compare(password, hash);
}

export function generateTokens(userId: string): AuthTokens {
  const accessToken = jwt.sign({ userId, version: (db.getUserById(userId) as any)?.sessionVersion || 0 }, ACCESS_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ userId, version: (db.getUserById(userId) as any)?.sessionVersion || 0 }, REFRESH_SECRET, { expiresIn: '7d' });
  return { accessToken, refreshToken };
}

export function verifyAccessToken(token: string): { userId: string } | null {
  try {
    return validateSession(jwt.verify(token, ACCESS_SECRET));
  } catch {
    return null;
  }
}

export function verifyRefreshToken(token: string): { userId: string } | null {
  try {
    return validateSession(jwt.verify(token, REFRESH_SECRET));
  } catch {
    return null;
  }
}

export function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication required. Please provide a valid bearer token.' },
    });
  }

  const token = authHeader.split(' ')[1];
  const payload = verifyAccessToken(token);
  if (!payload) {
    return res.status(401).json({
      success: false,
      error: { code: 'TOKEN_EXPIRED_OR_INVALID', message: 'Access token expired or invalid.' },
    });
  }

  const user = db.getUserById(payload.userId);
  if (!user) {
    return res.status(401).json({
      success: false,
      error: { code: 'USER_NOT_FOUND', message: 'User account not found.' },
    });
  }

  if (user.status === 'SUSPENDED') {
    return res.status(403).json({
      success: false,
      error: { code: 'ACCOUNT_SUSPENDED', message: 'This account has been suspended by administration.' },
    });
  }

  if (user.status === 'PENDING_VERIFICATION' || (user.role === 'STUDENT' && user.emailVerified === false)) {
    return res.status(403).json({
      success: false,
      error: { code: 'EMAIL_NOT_VERIFIED', message: 'Please verify your institutional email address before continuing.' },
    });
  }

  req.user = user;
  next();
}

/**
 * RBAC middleware generator that enforces one or more allowed UserRoles.
 * Rejects with 403 FORBIDDEN if the user role is not permitted.
 */
export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN_ROLE',
          message: `Access denied. This endpoint requires one of the following roles: [${allowedRoles.join(', ')}]. Your role is: ${req.user.role}.`,
        },
      });
    }

    next();
  };
}

export const requireAdmin = requireRoles('ADMIN', 'COLLEGE_ADMIN');
export const requireCollegeAdmin = requireRoles('COLLEGE_ADMIN', 'ADMIN');
export const requireFaculty = requireRoles('FACULTY', 'PROFESSOR', 'COLLEGE_ADMIN', 'ADMIN');
export const requireStudent = requireRoles('STUDENT');


function validateSession(payload: any): { userId: string } | null {
  const user = db.getUserById(payload.userId) as any;
  if (!user || user.status === 'SUSPENDED' || user.status === 'PENDING_VERIFICATION') return null;
  if (user.role === 'STUDENT' && user.emailVerified === false) return null;
  return (payload.version || 0) === (user.sessionVersion || 0) ? payload : null;
}
