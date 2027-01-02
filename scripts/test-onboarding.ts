import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import express from 'express';
import cookieParser from 'cookie-parser';
import { Server as SocketIOServer } from 'socket.io';
import { io as ioClient } from 'socket.io-client';

interface CapturedEmail {
  to: string;
  raw: string;
}

function startLocalSmtpCapture() {
  const captured: CapturedEmail[] = [];
  const server = net.createServer((socket) => {
    let buffer = '';
    let inData = false;
    let currentTo = '';
    let dataBuffer = '';

    socket.write('220 localhost ESMTP LocalCapture\r\n');
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      while (true) {
        if (inData) {
          const endIdx = buffer.indexOf('\r\n.\r\n');
          if (endIdx === -1) break;
          dataBuffer += buffer.slice(0, endIdx);
          buffer = buffer.slice(endIdx + 5);
          inData = false;
          captured.push({ to: currentTo, raw: dataBuffer });
          dataBuffer = '';
          currentTo = '';
          socket.write('250 OK: Message captured\r\n');
          continue;
        }
        const lineEnd = buffer.indexOf('\r\n');
        if (lineEnd === -1) break;
        const line = buffer.slice(0, lineEnd);
        buffer = buffer.slice(lineEnd + 2);
        const upper = line.toUpperCase();
        if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
          socket.write('250-localhost\r\n250 OK\r\n');
        } else if (upper.startsWith('MAIL FROM')) {
          socket.write('250 OK\r\n');
        } else if (upper.startsWith('RCPT TO')) {
          const match = line.match(/<([^>]+)>/);
          currentTo = match ? match[1].toLowerCase() : line.slice(8).trim().toLowerCase();
          socket.write('250 OK\r\n');
        } else if (upper === 'DATA') {
          inData = true;
          socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
        } else if (upper === 'QUIT') {
          socket.write('221 Bye\r\n');
          socket.end();
        } else {
          socket.write('250 OK\r\n');
        }
      }
    });
  });

  return new Promise<{
    port: number;
    captured: CapturedEmail[];
    close: () => Promise<void>;
  }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as net.AddressInfo;
      resolve({
        port: addr.port,
        captured,
        close: () => new Promise<void>((res) => server.close(() => res())),
      });
    });
  });
}

function extractTokenFromEmail(raw: string): string {
  // Handle quoted-printable soft line breaks if nodemailer wraps lines
  const normalized = raw.replace(/=\r?\n/g, '');
  const match = normalized.match(/#([a-f0-9]{64})/);
  assert.ok(match, `Expected 64-hex token in captured email fragment:\n${normalized}`);
  return match[1];
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'campus-onboarding-test-'));
const tempDataFile = path.join(tempDir, 'seed.json');
fs.copyFileSync(path.join(process.cwd(), '.campus_connect_data.json'), tempDataFile);
process.env.CAMPUS_CONNECT_DATABASE = path.join(tempDir, 'test.sqlite');
process.env.CAMPUS_CONNECT_DATA_FILE = tempDataFile;
process.env.APP_URL = 'http://127.0.0.1:3000';
process.env.ALLOWED_EMAIL_DOMAIN = 'rvce.edu.in';

const smtp = await startLocalSmtpCapture();
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = String(smtp.port);
delete process.env.SMTP_USER;
delete process.env.SMTP_PASS;

const { createApiRouter } = await import('../server/src/routes/api');
const { setupSockets } = await import('../server/src/sockets/socketHandler');
const { db } = await import('../server/src/db/store');
const { sql } = await import('../server/src/db/sqlite');
const { resetAccountRateLimits } = await import('../server/src/routes/accounts');
const { resetMailerTransport } = await import('../server/src/utils/mailer');

async function reqJson(
  baseUrl: string,
  endpoint: string,
  options: { method?: string; token?: string; body?: any; cookie?: string } = {}
) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  if (options.cookie) headers['Cookie'] = options.cookie;
  const res = await fetch(`${baseUrl}/api${endpoint}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const setCookie = res.headers.get('set-cookie') || '';
  return { status: res.status, body: await res.json(), setCookie };
}

async function runTests() {
  const app = express();
  app.use(cookieParser());
  app.use(express.json({ limit: '5mb' }));
  const server = http.createServer(app);
  const io = new SocketIOServer(server, { cors: { origin: false } });
  const socketManager = setupSockets(io);
  app.use('/api', createApiRouter(socketManager));

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${port}`;

  let passed = 0;
  const check = async (name: string, fn: () => Promise<void>) => {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  };

  try {
    console.log('\nRunning Verified Onboarding, SMTP & Full Student Journey Tests...\n');

    const newEmail = 'onboard.student@rvce.edu.in';
    const newUsn = '1RV26CS888';
    const newPassword = 'UniqueStudentPass!2026';

    await check('Signup blocks privileged role escalation, bad domain, bad USN, and weak/demo passwords', async () => {
      const priv = await reqJson(baseUrl, '/auth/register', {
        method: 'POST',
        body: { name: 'Bad', email: 'bad@rvce.edu.in', password: newPassword, department: 'CSE', role: 'ADMIN' },
      });
      assert.equal(priv.status, 403);
      assert.equal(priv.body.error.code, 'ROLE_REQUIRES_APPROVAL');

      const badDomain = await reqJson(baseUrl, '/auth/register', {
        method: 'POST',
        body: { name: 'Bad', email: 'bad@gmail.com', password: newPassword, department: 'CSE', usn: '1RV26CS887' },
      });
      assert.equal(badDomain.status, 403);
      assert.equal(badDomain.body.error.code, 'INVALID_DOMAIN');

      const badUsn = await reqJson(baseUrl, '/auth/register', {
        method: 'POST',
        body: { name: 'Bad', email: 'bad2@rvce.edu.in', password: newPassword, department: 'CSE', usn: 'NOTAUSN' },
      });
      assert.equal(badUsn.status, 400);
      assert.equal(badUsn.body.error.code, 'INVALID_USN_FORMAT');

      const demoPass = await reqJson(baseUrl, '/auth/register', {
        method: 'POST',
        body: { name: 'Bad', email: 'bad3@rvce.edu.in', password: 'Student@123', department: 'CSE', usn: '1RV26CS886' },
      });
      assert.equal(demoPass.status, 400);
    });

    let firstToken = '';
    await check('Unverified student signup sends hashed single-use token via SMTP and grants NO session', async () => {
      const reg = await reqJson(baseUrl, '/auth/register', {
        method: 'POST',
        body: {
          name: 'Onboard Student',
          email: newEmail,
          password: newPassword,
          department: 'Computer Science',
          usn: newUsn.toLowerCase(),
          degreeLevel: 'UG',
          year: 2,
          skills: ['TypeScript', 'React'],
        },
      });
      assert.equal(reg.status, 201);
      assert.equal(reg.body.data.requiresEmailVerification, true);
      assert.equal(reg.body.data.verificationSent, true);
      assert.equal(reg.body.data.tokens, undefined);
      assert.equal(reg.setCookie, '');
      assert.equal(reg.body.data.user.emailVerified, false);
      assert.equal(reg.body.data.user.status, 'PENDING_VERIFICATION');

      // Duplicate email / USN rejected
      const dupEmail = await reqJson(baseUrl, '/auth/register', {
        method: 'POST',
        body: { name: 'Dup', email: newEmail, password: newPassword, department: 'CSE', usn: '1RV26CS885' },
      });
      assert.equal(dupEmail.status, 409);
      assert.equal(dupEmail.body.error.code, 'EMAIL_ALREADY_EXISTS');

      const dupUsn = await reqJson(baseUrl, '/auth/register', {
        method: 'POST',
        body: { name: 'Dup', email: 'dup@rvce.edu.in', password: newPassword, department: 'CSE', usn: newUsn },
      });
      assert.equal(dupUsn.status, 409);
      assert.equal(dupUsn.body.error.code, 'USN_ALREADY_EXISTS');

      // Login blocked before verification
      const blockedLogin = await reqJson(baseUrl, '/auth/login', {
        method: 'POST',
        body: { email: newEmail, password: newPassword },
      });
      assert.equal(blockedLogin.status, 403);
      assert.equal(blockedLogin.body.error.code, 'EMAIL_NOT_VERIFIED');

      // Token captured in SMTP sink and stored ONLY as SHA-256 hash
      const mail = smtp.captured.find((m) => m.to === newEmail);
      assert.ok(mail, 'Expected verification email captured by local SMTP sink');
      firstToken = extractTokenFromEmail(mail.raw);
      const rawRow = sql.prepare('SELECT * FROM account_links WHERE hash=?').get(firstToken);
      assert.equal(rawRow, undefined, 'Raw token must NEVER be stored in SQLite');
      const hashedRow = sql
        .prepare('SELECT * FROM account_links WHERE hash=?')
        .get(createHash('sha256').update(firstToken).digest('hex')) as any;
      assert.ok(hashedRow, 'SHA-256 hash of token must exist in account_links');
      assert.equal(hashedRow.kind, 'email_verify');
    });

    await check('Malformed, invalid, and expired verification tokens return specific error codes', async () => {
      const badFmt = await reqJson(baseUrl, '/auth/verify-student-email', {
        method: 'POST',
        body: { token: 'not-hex' },
      });
      assert.equal(badFmt.status, 400);
      assert.equal(badFmt.body.error.code, 'TOKEN_INVALID_FORMAT');

      const notFound = await reqJson(baseUrl, '/auth/verify-student-email', {
        method: 'POST',
        body: { token: randomBytes(32).toString('hex') },
      });
      assert.equal(notFound.status, 400);
      assert.equal(notFound.body.error.code, 'TOKEN_INVALID');

      const expiredToken = randomBytes(32).toString('hex');
      const stu = db.getUserByEmail(newEmail)!;
      sql
        .prepare('INSERT INTO account_links(hash,kind,email,payload,expires,used,created_at) VALUES(?,?,?,?,?,0,?)')
        .run(
          createHash('sha256').update(expiredToken).digest('hex'),
          'email_verify',
          newEmail,
          JSON.stringify({ userId: stu.id }),
          Date.now() - 1000,
          Date.now() - 86400_000
        );
      const expiredRes = await reqJson(baseUrl, '/auth/verify-student-email', {
        method: 'POST',
        body: { token: expiredToken },
      });
      assert.equal(expiredRes.status, 400);
      assert.equal(expiredRes.body.error.code, 'TOKEN_EXPIRED');
    });

    let activeToken = '';
    await check('Resend enforces cooldown, invalidates old token, and suppresses account enumeration', async () => {
      // Unknown email returns generic 200
      const unknown = await reqJson(baseUrl, '/auth/email-verification/resend', {
        method: 'POST',
        body: { email: 'nobody@rvce.edu.in' },
      });
      assert.equal(unknown.status, 200);

      // Immediate resend hits 60s cooldown
      const cooldown = await reqJson(baseUrl, '/auth/email-verification/resend', {
        method: 'POST',
        body: { email: newEmail },
      });
      assert.equal(cooldown.status, 429);
      assert.equal(cooldown.body.error.code, 'RESEND_COOLDOWN');
      assert.ok(cooldown.body.error.retryAfterSeconds > 0);

      // Backdate created_at so resend succeeds
      sql
        .prepare("UPDATE account_links SET created_at=? WHERE lower(email)=? AND kind='email_verify'")
        .run(Date.now() - 61_000, newEmail);
      const beforeCount = smtp.captured.length;
      const resent = await reqJson(baseUrl, '/auth/email-verification/resend', {
        method: 'POST',
        body: { email: newEmail },
      });
      assert.equal(resent.status, 200);
      assert.equal(smtp.captured.length, beforeCount + 1);
      activeToken = extractTokenFromEmail(smtp.captured[smtp.captured.length - 1].raw);

      // First token is now invalidated
      const oldConfirm = await reqJson(baseUrl, '/auth/verify-student-email', {
        method: 'POST',
        body: { token: firstToken },
      });
      assert.equal(oldConfirm.status, 400);
      assert.equal(oldConfirm.body.error.code, 'TOKEN_ALREADY_USED');
    });

    await check('Full student journey: verify email -> login -> profile -> discover -> request -> accept -> chat', async () => {
      const verified = await reqJson(baseUrl, '/auth/verify-student-email', {
        method: 'POST',
        body: { token: activeToken },
      });
      assert.equal(verified.status, 200);
      assert.equal(verified.body.data.user.emailVerified, true);
      assert.equal(verified.body.data.user.status, 'ACTIVE');

      // Replay rejected
      const replay = await reqJson(baseUrl, '/auth/verify-student-email', {
        method: 'POST',
        body: { token: activeToken },
      });
      assert.equal(replay.status, 400);
      assert.equal(replay.body.error.code, 'TOKEN_ALREADY_USED');

      // Login now succeeds with tokens + refresh cookie
      const loginRes = await reqJson(baseUrl, '/auth/login', {
        method: 'POST',
        body: { email: newEmail, password: newPassword },
      });
      assert.equal(loginRes.status, 200);
      const studentToken = loginRes.body.data.tokens.accessToken as string;
      const studentId = loginRes.body.data.user.id as string;
      assert.ok(loginRes.setCookie.includes('campus_connect_refresh_token='));

      // Update profile
      const profileRes = await reqJson(baseUrl, `/users/${studentId}`, {
        method: 'PATCH',
        token: studentToken,
        body: { bio: 'Verified RVCE student ready to collaborate', skills: ['TypeScript', 'React', 'Node.js'] },
      });
      assert.equal(profileRes.status, 200);

      // Discover projects
      const projRes = await reqJson(baseUrl, '/projects', { token: studentToken });
      assert.equal(projRes.status, 200);
      assert.ok(projRes.body.data.length > 0);
      const targetProj = projRes.body.data.find((p: any) => p.creatorId !== studentId) || projRes.body.data[0];

      // Send collaboration request
      const reqSend = await reqJson(baseUrl, '/requests', {
        method: 'POST',
        token: studentToken,
        body: {
          receiverId: targetProj.creatorId,
          projectId: targetProj.id,
          purpose: 'Join project from verified onboarding flow',
          requiredSkill: 'TypeScript',
          reason: 'Built React/Node apps and excited to help.',
          expectedContribution: 'Implement frontend flows and API integration.',
          availability: '6 hrs/week',
        },
      });
      assert.equal(reqSend.status, 201);

      // Peer (owner of project) accepts request
      const owner = db.getUserById(targetProj.creatorId)!;
      const ownerLogin = await reqJson(baseUrl, '/auth/login', {
        method: 'POST',
        body: {
          email: owner.email,
          password: owner.role === 'FACULTY' ? 'Faculty@123' : 'Student@123',
        },
      });
      assert.equal(ownerLogin.status, 200);
      const ownerToken = ownerLogin.body.data.tokens.accessToken as string;

      const acceptRes = await reqJson(baseUrl, `/requests/${reqSend.body.data.id}/accept`, {
        method: 'POST',
        token: ownerToken,
      });
      assert.equal(acceptRes.status, 200);
      const convId = acceptRes.body.data.conversationId || acceptRes.body.data.conversation?.id;
      assert.ok(convId, 'Accepting request should create/return a conversationId');

      // First chat message via REST + real-time Socket.IO verification
      const peerSocket = ioClient(baseUrl, { auth: { token: ownerToken }, transports: ['websocket'] });
      await new Promise<void>((resolve) => peerSocket.once('connect', () => resolve()));
      peerSocket.emit('conversation:join', convId);
      await new Promise((r) => setTimeout(r, 50));

      const msgPromise = new Promise<any>((resolve) => peerSocket.once('message:new', resolve));
      const msgRes = await reqJson(baseUrl, `/conversations/${convId}/messages`, {
        method: 'POST',
        token: studentToken,
        body: { content: 'Hey! Excited to collaborate on this project.' },
      });
      assert.equal(msgRes.status, 201);
      const liveMsg = await msgPromise;
      assert.equal(liveMsg.content, 'Hey! Excited to collaborate on this project.');
      peerSocket.disconnect();
    });

    await check('Faculty invite & password recovery end-to-end via SMTP sink + token invalidation', async () => {
      resetAccountRateLimits();
      const principalLogin = await reqJson(baseUrl, '/auth/login', {
        method: 'POST',
        body: { email: 'principal@rvce.edu.in', password: 'Principal@123' },
      });
      const principalToken = principalLogin.body.data.tokens.accessToken as string;

      // Student denied faculty invite
      const stuLogin = await reqJson(baseUrl, '/auth/login', {
        method: 'POST',
        body: { email: newEmail, password: newPassword },
      });
      const stuToken = stuLogin.body.data.tokens.accessToken as string;
      const stuDenied = await reqJson(baseUrl, '/institution/faculty-invites', {
        method: 'POST',
        token: stuToken,
        body: { name: 'Nope', email: 'nope.fac@rvce.edu.in', department: 'CSE' },
      });
      assert.equal(stuDenied.status, 403);

      // Admin sends faculty invite
      const facEmail = 'new.faculty.onboard@rvce.edu.in';
      const invRes = await reqJson(baseUrl, '/institution/faculty-invites', {
        method: 'POST',
        token: principalToken,
        body: { name: 'Dr. New Mentor', email: facEmail, department: 'CSE' },
      });
      assert.equal(invRes.status, 200);
      const invMail = smtp.captured.find((m) => m.to === facEmail);
      assert.ok(invMail);
      const invToken = extractTokenFromEmail(invMail.raw);

      const activate = await reqJson(baseUrl, '/auth/account-link', {
        method: 'POST',
        body: { token: invToken, password: 'UniqueFacultyPass!2026' },
      });
      assert.equal(activate.status, 200);
      const invReplay = await reqJson(baseUrl, '/auth/account-link', {
        method: 'POST',
        body: { token: invToken, password: 'AnotherFacultyPass!2026' },
      });
      assert.equal(invReplay.status, 400);
      assert.equal(invReplay.body.error.code, 'TOKEN_ALREADY_USED');

      // Password recovery for student invalidates old session
      const recRes = await reqJson(baseUrl, '/auth/recovery', {
        method: 'POST',
        body: { email: newEmail },
      });
      assert.equal(recRes.status, 200);
      const recMail = [...smtp.captured].reverse().find((m) => m.to === newEmail);
      assert.ok(recMail);
      const recToken = extractTokenFromEmail(recMail.raw);

      const resetRes = await reqJson(baseUrl, '/auth/account-link', {
        method: 'POST',
        body: { token: recToken, password: 'ResetStudentPass!2026' },
      });
      assert.equal(resetRes.status, 200);

      // Old access token must now fail
      const stale = await reqJson(baseUrl, '/auth/me', { token: stuToken });
      assert.equal(stale.status, 401);

      // Old password fails, new password works
      const oldPwd = await reqJson(baseUrl, '/auth/login', {
        method: 'POST',
        body: { email: newEmail, password: newPassword },
      });
      assert.equal(oldPwd.status, 401);
      const newPwd = await reqJson(baseUrl, '/auth/login', {
        method: 'POST',
        body: { email: newEmail, password: 'ResetStudentPass!2026' },
      });
      assert.equal(newPwd.status, 200);
    });

    await check('Legacy v1 SQLite database migrates cleanly and preserves existing user access', async () => {
      const migDir = fs.mkdtempSync(path.join(os.tmpdir(), 'campus-mig-v1-'));
      const migDbPath = path.join(migDir, 'legacy.sqlite');
      try {
        const legacy = new DatabaseSync(migDbPath);
        legacy.exec(`
          CREATE TABLE metadata (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
          INSERT INTO metadata VALUES ('revision', 1);
          CREATE TABLE records (collection TEXT NOT NULL, id TEXT NOT NULL, position INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY(collection,id));
          CREATE TABLE settings (key TEXT PRIMARY KEY, body TEXT NOT NULL);
          CREATE TABLE account_links (hash TEXT PRIMARY KEY, kind TEXT NOT NULL, email TEXT NOT NULL, payload TEXT NOT NULL, expires INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0);
          PRAGMA user_version=1;
        `);
        legacy
          .prepare('INSERT INTO records(collection,id,position,body) VALUES(?,?,?,?)')
          .run(
            'users',
            'usr_legacy_1',
            0,
            JSON.stringify({
              id: 'usr_legacy_1',
              name: 'Legacy Student',
              email: 'legacy.student@rvce.edu.in',
              role: 'STUDENT',
              status: 'ACTIVE',
              verified: true,
              createdAt: '2025-01-01T00:00:00.000Z',
            })
          );
        legacy.close();

        const run = spawnSync(
          process.execPath,
          ['--import', 'tsx', '-e', "import('./server/src/db/sqlite.ts').then(({sql}) => { const u = JSON.parse(sql.prepare(\"SELECT body FROM records WHERE collection='users' AND id='usr_legacy_1'\").get().body); const v = sql.prepare('PRAGMA user_version').get().user_version; const cols = sql.prepare('PRAGMA table_info(account_links)').all().map(c => c.name); console.log(JSON.stringify({v, emailVerified: u.emailVerified, hasCreatedAt: cols.includes('created_at')})); sql.close(); })"],
          {
            env: { ...process.env, CAMPUS_CONNECT_DATABASE: migDbPath },
            encoding: 'utf8',
          }
        );
        assert.equal(run.status, 0, run.stderr);
        const result = JSON.parse(run.stdout.trim().split('\n').pop()!);
        assert.equal(result.v, 2);
        assert.equal(result.emailVerified, true);
        assert.equal(result.hasCreatedAt, true);
      } finally {
        fs.rmSync(migDir, { recursive: true, force: true });
      }
    });

    await check('First-admin bootstrap CLI creates first admin, rejects demo password, and guards duplicate admins', async () => {
      const cliDir = fs.mkdtempSync(path.join(os.tmpdir(), 'campus-cli-admin-'));
      const cliDbPath = path.join(cliDir, 'fresh.sqlite');
      const emptySeedPath = path.join(cliDir, 'empty.json');
      fs.writeFileSync(
        emptySeedPath,
        JSON.stringify({
          users: [],
          projects: [],
          opportunities: [],
          requests: [],
          conversations: [],
          messages: [],
          events: [],
          notifications: [],
          reviews: [],
          reports: [],
          portfolioItems: [],
          researchOpportunities: [],
          researchApplications: [],
          announcements: [],
          departments: [],
        }),
        'utf8'
      );
      const baseEnv = {
        ...process.env,
        NODE_ENV: 'production',
        CAMPUS_CONNECT_DATABASE: cliDbPath,
        CAMPUS_CONNECT_DATA_FILE: emptySeedPath,
        JWT_ACCESS_SECRET: 'test-access-secret-at-least-32-characters-long',
        JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-characters-long',
      };
      try {
        const badPwd = spawnSync(
          process.execPath,
          ['--import', 'tsx', 'scripts/create-admin.ts', '--create', '--email', 'root@rvce.edu.in', '--name', 'Root Admin'],
          {
            env: { ...baseEnv, ADMIN_PASSWORD: 'Admin@123' },
            encoding: 'utf8',
          }
        );
        assert.notEqual(badPwd.status, 0);

        const ok = spawnSync(
          process.execPath,
          ['--import', 'tsx', 'scripts/create-admin.ts', '--create', '--email', 'root@rvce.edu.in', '--name', 'Root Admin', '--role', 'COLLEGE_ADMIN'],
          {
            env: { ...baseEnv, ADMIN_PASSWORD: 'SuperUniqueAdminPassword!2026' },
            encoding: 'utf8',
          }
        );
        assert.equal(ok.status, 0, ok.stderr);

        const dup = spawnSync(
          process.execPath,
          ['--import', 'tsx', 'scripts/create-admin.ts', '--create', '--email', 'second@rvce.edu.in', '--name', 'Second Admin', '--role', 'COLLEGE_ADMIN'],
          {
            env: { ...baseEnv, ADMIN_PASSWORD: 'AnotherUniqueAdminPassword!2026' },
            encoding: 'utf8',
          }
        );
        assert.notEqual(dup.status, 0);
      } finally {
        fs.rmSync(cliDir, { recursive: true, force: true });
      }
    });

    console.log(`\n✅ All ${passed} verified onboarding, SMTP & full student journey tests passed!\n`);
  } finally {
    resetMailerTransport();
    io.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await smtp.close();
    sql.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('\n❌ Onboarding tests failed:', err);
  process.exit(1);
});
