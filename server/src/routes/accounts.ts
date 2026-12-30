import { Router } from 'express';
import { randomBytes, createHash, randomUUID } from 'node:crypto';
import { db } from '../db/store';
import { sql } from '../db/sqlite';
import { authenticate, requireCollegeAdmin, hashPassword, AuthenticatedRequest } from '../utils/auth';
import { isEmailConfigured, sendEmail } from '../utils/mailer';

export type AccountLinkKind = 'invite' | 'reset' | 'email_verify';

export const hashAccountToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

const strong = (value: unknown): value is string =>
  typeof value === 'string' && value.length >= 12 && value.length <= 72;

const DEMO_PASSWORDS = new Set(['Student@123', 'Faculty@123', 'Principal@123', 'Admin@123']);
const TOKEN_HEX_RE = /^[a-f0-9]{64}$/;
const GENERIC_RECOVERY_MSG = 'If an eligible account exists, a recovery email has been sent.';
const GENERIC_RESEND_MSG = 'If an unverified student account exists for this email, a verification link has been sent.';
const RESEND_COOLDOWN_MS = 60_000;
const RATE_WINDOW_MS = 15 * 60_000;

const TTL_BY_KIND: Record<AccountLinkKind, number> = {
  invite: 48 * 60 * 60 * 1000, // 48 hours
  reset: 30 * 60 * 1000, // 30 minutes
  email_verify: 24 * 60 * 60 * 1000, // 24 hours
};

const attempts = new Map<string, { count: number; until: number }>();

export function isAccountEmailConfigured(): boolean {
  const origin = process.env.APP_URL || '';
  if (!origin || !/^https?:\/\//i.test(origin) || !isEmailConfigured()) return false;
  if (process.env.NODE_ENV === 'production' && !origin.startsWith('https://')) return false;
  return true;
}

class AccountLinkError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400
  ) {
    super(message);
  }
}

export async function issueAccountLink(
  kind: AccountLinkKind,
  email: string,
  payload: Record<string, any>
): Promise<{ expiresAt: string }> {
  const origin = process.env.APP_URL;
  if (!origin || !/^https?:\/\//i.test(origin) || !isEmailConfigured()) {
    throw new AccountLinkError(
      'EMAIL_NOT_CONFIGURED',
      'Account email is not configured. Contact your administrator.',
      503
    );
  }
  if (process.env.NODE_ENV === 'production' && !origin.startsWith('https://')) {
    throw new AccountLinkError(
      'EMAIL_NOT_CONFIGURED',
      'Account email requires an HTTPS APP_URL in production.',
      503
    );
  }

  const normalizedEmail = email.trim().toLowerCase();
  const now = Date.now();
  const expires = now + TTL_BY_KIND[kind];
  const token = randomBytes(32).toString('hex');
  const hash = hashAccountToken(token);

  // Invalidate any previous unused links for the same (email, kind) so only the newest link works
  sql
    .prepare('UPDATE account_links SET used=1 WHERE lower(email)=? AND kind=? AND used=0')
    .run(normalizedEmail, kind);

  sql
    .prepare('INSERT INTO account_links(hash,kind,email,payload,expires,used,created_at) VALUES(?,?,?,?,?,0,?)')
    .run(hash, kind, normalizedEmail, JSON.stringify(payload), expires, now);

  const routePath = kind === 'email_verify' ? '/verify-email' : '/account-access';
  const link = new URL(routePath, origin);
  link.hash = token;

  const subject =
    kind === 'invite'
      ? 'Your Campus Connect faculty invitation'
      : kind === 'email_verify'
      ? 'Verify your Campus Connect student email'
      : 'Reset your Campus Connect password';

  const actionText =
    kind === 'invite'
      ? 'Accept your faculty invitation'
      : kind === 'email_verify'
      ? 'Verify your institutional email address'
      : 'Reset your password';

  const expiryText =
    kind === 'invite' ? '48 hours' : kind === 'email_verify' ? '24 hours' : '30 minutes';

  try {
    const sent = await sendEmail({
      to: normalizedEmail,
      subject,
      text: `${actionText}: ${link.toString()}\nThis link can be used once and expires in ${expiryText}. If you did not request this, ignore this email.`,
    });
    if (!sent) {
      throw new AccountLinkError('EMAIL_DELIVERY_FAILED', 'Email delivery is unavailable.', 503);
    }
  } catch (error) {
    sql.prepare('DELETE FROM account_links WHERE hash=?').run(hash);
    if (error instanceof AccountLinkError) throw error;
    throw new AccountLinkError('EMAIL_DELIVERY_FAILED', 'Email delivery failed. Please try again later.', 503);
  }

  return { expiresAt: new Date(expires).toISOString() };
}

function getLatestLinkCreatedAt(email: string, kind: AccountLinkKind): number {
  const row = sql
    .prepare('SELECT MAX(created_at) AS latest FROM account_links WHERE lower(email)=? AND kind=?')
    .get(email.trim().toLowerCase(), kind) as { latest?: number | null } | undefined;
  return Number(row?.latest || 0);
}

function checkRateLimit(key: string, maxRequests: number): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (entry && entry.until > now && entry.count >= maxRequests) {
    return false;
  }
  if (!entry || entry.until <= now) {
    attempts.set(key, { count: 1, until: now + RATE_WINDOW_MS });
  } else {
    entry.count++;
  }
  if (attempts.size > 10_000) {
    for (const [id, item] of attempts) {
      if (item.until < now) attempts.delete(id);
    }
  }
  return true;
}

export function resetAccountRateLimits(): void {
  attempts.clear();
}

export function createAccountsRouter() {
  const router = Router();

  const limitedPaths: Record<string, number> = {
    '/auth/recovery': 10,
    '/auth/account-link': 10,
    '/auth/verify-student-email': 15,
    '/auth/email-verification/resend': 5,
    '/institution/faculty-invites': 10,
  };

  router.use((req, res, next) => {
    const max = limitedPaths[req.path];
    if (!max) return next();
    const key = `${req.ip}:${req.path}`;
    if (!checkRateLimit(key, max)) {
      return res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many attempts. Try again in 15 minutes.',
        },
      });
    }
    next();
  });

  // Faculty Invitation (Admin -> Institutional Email)
  router.post('/institution/faculty-invites', authenticate, requireCollegeAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const { name, department } = req.body;
      const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const domain = process.env.ALLOWED_EMAIL_DOMAIN || 'rvce.edu.in';

      if (
        typeof name !== 'string' ||
        !name.trim() ||
        typeof department !== 'string' ||
        !department.trim() ||
        !email.endsWith('@' + domain) ||
        !req.user?.institutionId
      ) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Name, department, and an @${domain} institutional email are required.`,
          },
        });
      }

      if (db.getUserByEmail(email)) {
        return res.status(409).json({
          success: false,
          error: { code: 'EMAIL_ALREADY_EXISTS', message: 'An account already exists for this email.' },
        });
      }

      const issued = await issueAccountLink('invite', email, {
        name: name.trim(),
        department: department.trim(),
        institutionId: req.user.institutionId,
        invitedBy: req.user.id,
      });

      return res.json({
        success: true,
        message: 'Faculty invitation sent. It expires in 48 hours.',
        data: { email, expiresAt: issued.expiresAt },
      });
    } catch (error) {
      const code = error instanceof AccountLinkError ? error.code : 'EMAIL_DELIVERY_FAILED';
      const status = error instanceof AccountLinkError ? error.status : 503;
      const message =
        error instanceof AccountLinkError
          ? error.message
          : 'Invitation could not be delivered. Check email configuration and try again.';
      return res.status(status).json({ success: false, error: { code, message } });
    }
  });

  // Password Recovery Request (anti-enumeration)
  router.post('/auth/recovery', async (req, res) => {
    try {
      if (!isAccountEmailConfigured()) {
        return res.status(503).json({
          success: false,
          error: {
            code: 'EMAIL_NOT_CONFIGURED',
            message: 'Account email is not configured. Contact your administrator.',
          },
        });
      }
      const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const user = db.getUserByEmail(email);
      if (user && user.status !== 'SUSPENDED') {
        const latest = getLatestLinkCreatedAt(email, 'reset');
        if (Date.now() - latest >= RESEND_COOLDOWN_MS) {
          await issueAccountLink('reset', email, { userId: user.id });
        }
      }
      return res.json({ success: true, message: GENERIC_RECOVERY_MSG });
    } catch {
      return res.json({ success: true, message: GENERIC_RECOVERY_MSG });
    }
  });

  // Student Email Verification — Confirm single-use token
  router.post('/auth/verify-student-email', (req, res) => {
    const rawToken = req.body?.token;
    if (typeof rawToken !== 'string' || !TOKEN_HEX_RE.test(rawToken)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'TOKEN_INVALID_FORMAT',
          message: 'Verification link token is malformed.',
        },
      });
    }

    sql.exec('BEGIN IMMEDIATE');
    try {
      db.reload();
      const link = sql
        .prepare("SELECT * FROM account_links WHERE hash=? AND kind='email_verify'")
        .get(hashAccountToken(rawToken)) as any;

      if (!link) {
        throw new AccountLinkError('TOKEN_INVALID', 'This verification link is invalid.', 400);
      }
      if (Number(link.used) !== 0) {
        throw new AccountLinkError(
          'TOKEN_ALREADY_USED',
          'This verification link has already been used.',
          400
        );
      }
      if (Number(link.expires) <= Date.now()) {
        throw new AccountLinkError(
          'TOKEN_EXPIRED',
          'This verification link has expired. Request a new verification email.',
          400
        );
      }

      const payload = JSON.parse(String(link.payload));
      const user = db.getUserById(payload.userId) as any;
      if (!user || user.role !== 'STUDENT' || user.email.toLowerCase() !== String(link.email).toLowerCase()) {
        throw new AccountLinkError(
          'ACCOUNT_UNAVAILABLE',
          'This verification link is no longer valid for this account.',
          400
        );
      }
      if (user.status === 'SUSPENDED') {
        throw new AccountLinkError(
          'ACCOUNT_SUSPENDED',
          'This account has been suspended by administration.',
          403
        );
      }

      const now = new Date().toISOString();
      const nextStatus = user.status === 'PENDING_VERIFICATION' ? 'ACTIVE' : user.status;
      const updated = db.updateUser(user.id, {
        emailVerified: true,
        emailVerifiedAt: user.emailVerifiedAt || now,
        status: nextStatus,
      } as any);

      sql
        .prepare("UPDATE account_links SET used=1 WHERE lower(email)=? AND kind='email_verify'")
        .run(String(link.email).toLowerCase());

      sql.exec('COMMIT');
      return res.json({
        success: true,
        message: 'Email verified successfully. You can now sign in.',
        data: {
          user: db.sanitizeUser(updated || user),
          verifiedAt: updated?.emailVerifiedAt || now,
        },
      });
    } catch (error) {
      sql.exec('ROLLBACK');
      db.reload();
      if (error instanceof AccountLinkError) {
        return res.status(error.status).json({
          success: false,
          error: { code: error.code, message: error.message },
        });
      }
      return res.status(400).json({
        success: false,
        error: { code: 'VERIFICATION_FAILED', message: 'Unable to verify email address.' },
      });
    }
  });

  // Student Email Verification — Resend link with cooldown & anti-enumeration
  router.post('/auth/email-verification/resend', async (req, res) => {
    try {
      if (!isAccountEmailConfigured()) {
        return res.status(503).json({
          success: false,
          error: {
            code: 'EMAIL_NOT_CONFIGURED',
            message: 'Account email is not configured. Contact your administrator.',
          },
        });
      }

      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      if (!email || !email.includes('@')) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'A valid institutional email is required.' },
        });
      }

      const user = db.getUserByEmail(email);
      if (!user || user.role !== 'STUDENT' || user.status === 'SUSPENDED' || user.emailVerified !== false) {
        return res.json({
          success: true,
          message: GENERIC_RESEND_MSG,
        });
      }

      const latest = getLatestLinkCreatedAt(email, 'email_verify');
      const elapsed = Date.now() - latest;
      if (latest > 0 && elapsed < RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          success: false,
          error: {
            code: 'RESEND_COOLDOWN',
            message: `Please wait ${retryAfterSeconds} seconds before requesting another verification email.`,
            retryAfterSeconds,
          },
        });
      }

      const issued = await issueAccountLink('email_verify', email, { userId: user.id });
      return res.json({
        success: true,
        message: GENERIC_RESEND_MSG,
        data: { expiresAt: issued.expiresAt, retryAfterSeconds: Math.ceil(RESEND_COOLDOWN_MS / 1000) },
      });
    } catch (error) {
      if (error instanceof AccountLinkError) {
        return res.status(error.status).json({
          success: false,
          error: { code: error.code, message: error.message },
        });
      }
      return res.status(503).json({
        success: false,
        error: {
          code: 'EMAIL_DELIVERY_FAILED',
          message: 'Verification email could not be delivered. Please try again later.',
        },
      });
    }
  });

  // Consume Faculty Invite or Password Reset Link
  router.post('/auth/account-link', (req, res) => {
    const rawToken = req.body?.token;
    const password = req.body?.password;

    if (typeof rawToken !== 'string' || !TOKEN_HEX_RE.test(rawToken)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'TOKEN_INVALID_FORMAT',
          message: 'Use a valid account link.',
        },
      });
    }
    if (!strong(password) || DEMO_PASSWORDS.has(password)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'WEAK_PASSWORD',
          message: 'Use a unique password between 12 and 72 characters.',
        },
      });
    }

    sql.exec('BEGIN IMMEDIATE');
    try {
      db.reload();
      const link = sql
        .prepare("SELECT * FROM account_links WHERE hash=? AND kind IN ('invite','reset')")
        .get(hashAccountToken(rawToken)) as any;

      if (!link) {
        throw new AccountLinkError('TOKEN_INVALID', 'This link is invalid, expired, or already used.', 400);
      }
      if (Number(link.used) !== 0) {
        throw new AccountLinkError('TOKEN_ALREADY_USED', 'This link has already been used.', 400);
      }
      if (Number(link.expires) <= Date.now()) {
        throw new AccountLinkError('TOKEN_EXPIRED', 'This link has expired. Request a new link.', 400);
      }

      const payload = JSON.parse(String(link.payload));
      const now = new Date().toISOString();

      if (link.kind === 'invite') {
        const inviter = db.getUserById(payload.invitedBy);
        if (
          !inviter ||
          inviter.status !== 'ACTIVE' ||
          !['ADMIN', 'COLLEGE_ADMIN'].includes(inviter.role) ||
          inviter.institutionId !== payload.institutionId
        ) {
          throw new AccountLinkError('ACCOUNT_UNAVAILABLE', 'This invitation is no longer available.', 400);
        }
        if (db.getUserByEmail(link.email)) {
          throw new AccountLinkError(
            'EMAIL_ALREADY_EXISTS',
            'An account already exists. Use password recovery.',
            409
          );
        }
        db.createUser({
          id: randomUUID(),
          name: payload.name,
          email: String(link.email).toLowerCase(),
          department: payload.department,
          institutionId: payload.institutionId,
          role: 'FACULTY',
          verified: true,
          verificationStatus: 'VERIFIED',
          emailVerified: true,
          emailVerifiedAt: now,
          status: 'ACTIVE',
          passwordHash: hashPassword(password),
          sessionVersion: 0,
          avatar: '',
          bio: '',
          year: 0,
          skills: [],
          interests: [],
          languages: [],
          researchInterests: [],
          areasOfExpertise: [],
          availability: 'AVAILABLE',
          createdAt: now,
          updatedAt: now,
          lastSeen: now,
          stats: { completedProjects: 0, collaborationCount: 0, rating: 0, reviewCount: 0 },
        } as any);
      } else {
        const user = db.getUserById(payload.userId) as any;
        if (!user || user.status === 'SUSPENDED' || user.email.toLowerCase() !== String(link.email).toLowerCase()) {
          throw new AccountLinkError('ACCOUNT_UNAVAILABLE', 'This link is no longer available.', 400);
        }
        db.updateUser(user.id, {
          passwordHash: hashPassword(password),
          sessionVersion: (user.sessionVersion || 0) + 1,
        } as any);
      }

      sql
        .prepare('UPDATE account_links SET used=1 WHERE lower(email)=? AND kind=?')
        .run(String(link.email).toLowerCase(), link.kind);

      sql.exec('COMMIT');
      return res.json({
        success: true,
        message: 'Your account is ready. Sign in with your new password.',
      });
    } catch (error) {
      sql.exec('ROLLBACK');
      db.reload();
      if (error instanceof AccountLinkError) {
        return res.status(error.status).json({
          success: false,
          error: { code: error.code, message: error.message },
        });
      }
      return res.status(400).json({
        success: false,
        error: { code: 'ACCOUNT_LINK_FAILED', message: 'Unable to update account.' },
      });
    }
  });

  return router;
}
