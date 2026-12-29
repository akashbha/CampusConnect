import { Router } from 'express';
import { randomBytes, createHash, randomUUID } from 'node:crypto';
import { db } from '../db/store';
import { sql } from '../db/sqlite';
import { authenticate, requireCollegeAdmin, hashPassword, AuthenticatedRequest } from '../utils/auth';
import { sendEmail } from '../utils/mailer';

const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const strong = (value: unknown): value is string => typeof value === 'string' && value.length >= 12 && value.length <= 72;
const generic = 'If an eligible account exists, a recovery email has been sent.';
const attempts = new Map<string, { count: number; until: number }>();
export function createAccountsRouter() {
  const router = Router();
  router.use((req, res, next) => {
    if (!['/auth/recovery', '/auth/account-link', '/institution/faculty-invites'].includes(req.path)) return next();
    const key = `${req.ip}:${req.path}`;
    const entry = attempts.get(key);
    if (entry && entry.until > Date.now() && entry.count >= 10) return res.status(429).json({ success: false, error: { message: 'Too many attempts. Try again in 15 minutes.' } });
    if (!entry || entry.until <= Date.now()) attempts.set(key, { count: 1, until: Date.now() + 900000 });
    else entry.count++;
    if (attempts.size > 10000) for (const [id, item] of attempts) if (item.until < Date.now()) attempts.delete(id);
    next();
  });
  async function issue(kind: string, email: string, payload: any) {
    const origin = process.env.APP_URL;
    if (!origin || !/^https?:\/\//.test(origin) || !process.env.SMTP_HOST || !process.env.SMTP_USER) throw new Error('Account email is not configured. Contact your administrator.');
    if (process.env.NODE_ENV === 'production' && !origin.startsWith('https://')) throw new Error('Account email requires an HTTPS app URL.');
    const token = randomBytes(32).toString('hex');
    const hash = digest(token);
    sql.prepare('INSERT INTO account_links(hash,kind,email,payload,expires) VALUES(?,?,?,?,?)').run(hash, kind, email, JSON.stringify(payload), Date.now() + (kind === 'invite' ? 172800000 : 1800000));
    const link = new URL('/account-access', origin); link.hash = token;
    try {
      const sent = await sendEmail({ to: email, subject: kind === 'invite' ? 'Your Campus Connect faculty invitation' : 'Reset your Campus Connect password', text: `${kind === 'invite' ? 'Accept your faculty invitation' : 'Reset your password'}: ${link.toString()}\nThis link can be used once and expires in ${kind === 'invite' ? '48 hours' : '30 minutes'}. If you did not request this, ignore this email.` });
      if (!sent) throw new Error('Email delivery is unavailable.');
    } catch (error) { sql.prepare('DELETE FROM account_links WHERE hash=?').run(hash); throw error; }
  }
  router.post('/institution/faculty-invites', authenticate, requireCollegeAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const { name, department } = req.body;
      const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const domain = process.env.ALLOWED_EMAIL_DOMAIN || 'rvce.edu.in';
      if (typeof name !== 'string' || !name.trim() || typeof department !== 'string' || !department.trim() || !email.endsWith('@' + domain) || !req.user?.institutionId) return res.status(400).json({ success: false, error: { message: 'Name, department, and an institutional email are required.' } });
      if (db.getUserByEmail(email)) return res.status(409).json({ success: false, error: { message: 'An account already exists for this email.' } });
      await issue('invite', email, { name: name.trim(), department: department.trim(), institutionId: req.user.institutionId, invitedBy: req.user.id });
      return res.json({ success: true, message: 'Faculty invitation sent. It expires in 48 hours.' });
    } catch { return res.status(503).json({ success: false, error: { message: 'Invitation could not be delivered. Check email configuration and try again.' } }); }
  });
  router.post('/auth/recovery', async (req, res) => {
    try {
      if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.APP_URL) return res.status(503).json({ success: false, error: { message: 'Account email is not configured. Contact your administrator.' } });
      const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const user = db.getUserByEmail(email);
      if (user && user.status !== 'SUSPENDED') await issue('reset', email, { userId: user.id });
      return res.json({ success: true, message: generic });
    } catch { return res.json({ success: true, message: generic }); }
  });
  router.post('/auth/account-link', (req, res) => {
    if (!strong(req.body.password) || typeof req.body.token !== 'string' || !/^[a-f0-9]{64}$/.test(req.body.token)) return res.status(400).json({ success: false, error: { message: 'Use a valid link and a password between 12 and 72 characters.' } });
    sql.exec('BEGIN IMMEDIATE');
    try {
      db.reload();
      const link = sql.prepare('SELECT * FROM account_links WHERE hash=? AND used=0 AND expires>?').get(digest(req.body.token), Date.now()) as any;
      if (!link) throw new Error('This link is invalid, expired, or already used.');
      const payload = JSON.parse(link.payload);
      const now = new Date().toISOString();
      if (link.kind === 'invite') {
        const inviter = db.getUserById(payload.invitedBy);
        if (!inviter || inviter.status !== 'ACTIVE' || !['ADMIN','COLLEGE_ADMIN'].includes(inviter.role) || inviter.institutionId !== payload.institutionId) throw new Error('This invitation is no longer available.');
        if (db.getUserByEmail(link.email)) throw new Error('An account already exists. Use password recovery.');
        db.createUser({ id: randomUUID(), name: payload.name, email: link.email, department: payload.department, institutionId: payload.institutionId, role: 'FACULTY', verified: true, verificationStatus: 'VERIFIED', status: 'ACTIVE', passwordHash: hashPassword(req.body.password), sessionVersion: 0, avatar: '', bio: '', year: 0, skills: [], interests: [], languages: [], researchInterests: [], areasOfExpertise: [], availability: 'AVAILABLE', createdAt: now, updatedAt: now, lastSeen: now, stats: { completedProjects: 0, collaborationCount: 0, rating: 0, reviewCount: 0 } } as any);
      } else {
        const user = db.getUserById(payload.userId) as any;
        if (!user || user.status === 'SUSPENDED' || user.email.toLowerCase() !== link.email) throw new Error('This link is no longer available.');
        db.updateUser(user.id, { passwordHash: hashPassword(req.body.password), sessionVersion: (user.sessionVersion || 0) + 1 } as any);
      }
      sql.prepare('UPDATE account_links SET used=1 WHERE email=? AND kind=?').run(link.email, link.kind);
      sql.exec('COMMIT');
      return res.json({ success: true, message: 'Your account is ready. Sign in with your new password.' });
    } catch (error) {
      sql.exec('ROLLBACK'); db.reload();
      return res.status(400).json({ success: false, error: { message: error instanceof Error ? error.message : 'Unable to update account.' } });
    }
  });
  return router;
}
