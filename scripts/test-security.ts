import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { Server as SocketIOServer } from 'socket.io';
import { io as ioClient } from 'socket.io-client';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'campus-sec-test-'));
const tempDataFile = path.join(tempDir, 'seed.json');
fs.copyFileSync(path.join(process.cwd(), '.campus_connect_data.json'), tempDataFile);
process.env.CAMPUS_CONNECT_DATABASE = path.join(tempDir, 'test.sqlite');
process.env.CAMPUS_CONNECT_DATA_FILE = tempDataFile;

const { createApiRouter } = await import('../server/src/routes/api');
const { setupSockets } = await import('../server/src/sockets/socketHandler');
const { db } = await import('../server/src/db/store');
const { sql } = await import('../server/src/db/sqlite');

function containsSensitiveKey(value: unknown, pathSoFar = ''): string | null {
  if (!value || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = containsSensitiveKey(value[i], `${pathSoFar}[${i}]`);
      if (hit) return hit;
    }
    return null;
  }
  for (const [k, v] of Object.entries(value)) {
    if (k === 'passwordHash' || k === 'sessionVersion') {
      return `${pathSoFar}.${k}`;
    }
    const hit = containsSensitiveKey(v, `${pathSoFar}.${k}`);
    if (hit) return hit;
  }
  return null;
}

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
  const json = await res.json();
  return { status: res.status, body: json, headers: res.headers };
}

async function loginAs(baseUrl: string, email: string, password: string) {
  const res = await reqJson(baseUrl, '/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  assert.equal(res.status, 200, `Login failed for ${email}: ${JSON.stringify(res.body)}`);
  const setCookie = res.headers.get('set-cookie') || '';
  return {
    token: res.body.data.tokens.accessToken as string,
    user: res.body.data.user,
    cookie: setCookie.split(';')[0],
  };
}

async function runTests() {
  const app = express();
  app.use(cookieParser());
  app.use(express.json({ limit: '15mb' }));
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
    console.log('\nRunning Phase 1 & 2 Security + Regression Tests...\n');

    const admin = await loginAs(baseUrl, 'admin@campusconnect.edu', 'Admin@123');
    const principal = await loginAs(baseUrl, 'principal@rvce.edu.in', 'Principal@123');
    const akash = await loginAs(baseUrl, 'demo.student@rvce.edu.in', 'Student@123');
    const priya = await loginAs(baseUrl, 'priya.sharma@rvce.edu.in', 'Student@123');
    const rahul = await loginAs(baseUrl, 'rahul.verma@rvce.edu.in', 'Student@123');
    const arjun = await loginAs(baseUrl, 'arjun.deshmukh@rvce.edu.in', 'Student@123');

    await check('Socket.IO rejects unauthenticated userId spoofing (auth + query)', async () => {
      const failAuth = await new Promise<string>((resolve) => {
        const s = ioClient(baseUrl, { auth: { userId: 'usr_admin' }, reconnection: false, timeout: 2000 });
        s.on('connect', () => { s.disconnect(); resolve('CONNECTED'); });
        s.on('connect_error', (err) => { s.disconnect(); resolve(err.message); });
      });
      assert.equal(failAuth, 'Socket authentication failed');

      const failQuery = await new Promise<string>((resolve) => {
        const s = ioClient(baseUrl, { query: { userId: 'usr_admin' }, reconnection: false, timeout: 2000 });
        s.on('connect', () => { s.disconnect(); resolve('CONNECTED'); });
        s.on('connect_error', (err) => { s.disconnect(); resolve(err.message); });
      });
      assert.equal(failQuery, 'Socket authentication failed');
    });

    await check('Socket.IO accepts valid JWT access token', async () => {
      const status = await new Promise<string>((resolve) => {
        const s = ioClient(baseUrl, { auth: { token: akash.token }, reconnection: false, timeout: 2000 });
        s.on('connect', () => { s.disconnect(); resolve('CONNECTED'); });
        s.on('connect_error', (err) => { s.disconnect(); resolve(err.message); });
      });
      assert.equal(status, 'CONNECTED');
    });

    await check('No passwordHash or sessionVersion leaks across API endpoints', async () => {
      const endpoints = [
        { url: '/auth/me', token: akash.token },
        { url: '/users', token: akash.token },
        { url: '/users/usr_priya', token: akash.token },
        { url: '/matches', token: akash.token },
        { url: '/matches/usr_priya', token: akash.token },
        { url: '/opportunities', token: akash.token },
        { url: '/projects', token: akash.token },
        { url: '/requests', token: akash.token },
        { url: '/conversations', token: akash.token },
        { url: '/notifications', token: akash.token },
        { url: '/admin/users', token: admin.token },
        { url: '/institution/faculty', token: akash.token },
        { url: '/institution/students', token: principal.token },
      ];
      for (const ep of endpoints) {
        const res = await reqJson(baseUrl, ep.url, { token: ep.token });
        assert.equal(res.status, 200, `Expected 200 for ${ep.url}, got ${res.status}`);
        const leak = containsSensitiveKey(res.body);
        assert.equal(leak, null, `Sensitive key leaked at ${ep.url}: ${leak}`);
      }
    });

    await check('Cross-domain prefix email spoofing is blocked', async () => {
      const res = await reqJson(baseUrl, '/auth/login', {
        method: 'POST',
        body: { email: 'priya.sharma@evil.example', password: 'Student@123' },
      });
      assert.equal(res.status, 401);
      assert.equal(db.getUserByEmail('priya.sharma@evil.example'), undefined);
    });

    await check('PUT/PATCH /requests/:id blocks mass-assignment bypass', async () => {
      const res = await reqJson(baseUrl, '/requests/req_1', {
        method: 'PUT',
        token: arjun.token,
        body: { senderId: 'usr_admin', receiverId: 'usr_akash' },
      });
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, 'INVALID_STATUS');
    });

    await check('Request accept cannot hijack an unrelated project', async () => {
      const victimProj = await reqJson(baseUrl, '/opportunities', {
        method: 'POST',
        token: principal.token,
        body: {
          title: 'Private Industry Project',
          description: 'Faculty-only secret project',
          category: 'Research',
        },
      });
      assert.equal(victimProj.status, 201);
      const industryId = victimProj.body.data.id;

      // Student cannot view industry project by ID
      const directView = await reqJson(baseUrl, `/opportunities/${industryId}`, { token: akash.token });
      assert.equal(directView.status, 403);
      const projView = await reqJson(baseUrl, `/projects/${industryId}`, { token: akash.token });
      assert.equal(projView.status, 403);

      // Student cannot target industry project in collaboration request
      const badReq = await reqJson(baseUrl, '/requests', {
        method: 'POST',
        token: akash.token,
        body: {
          receiverId: priya.user.id,
          projectId: industryId,
          purpose: 'Hijack test',
          reason: 'Should fail',
          expectedContribution: 'None',
        },
      });
      assert.equal(badReq.status, 404);

      // Even for a visible project Rahul doesn't own/join, Priya accepting shouldn't add Akash to Rahul's project
      const rahulProj = await reqJson(baseUrl, '/opportunities', {
        method: 'POST',
        token: rahul.token,
        body: {
          title: 'Rahul Private Team',
          description: 'Rahul owns this',
          category: 'Robotics',
        },
      });
      assert.equal(rahulProj.status, 201);
      const rpId = rahulProj.body.data.id;
      const forgedReq = await reqJson(baseUrl, '/requests', {
        method: 'POST',
        token: akash.token,
        body: {
          receiverId: priya.user.id,
          projectId: rpId,
          purpose: 'Join Rahul team via Priya',
          reason: 'Testing hijacking guard',
          expectedContribution: 'Testing',
        },
      });
      assert.equal(forgedReq.status, 201);
      const acc = await reqJson(baseUrl, `/requests/${forgedReq.body.data.id}/accept`, {
        method: 'POST',
        token: priya.token,
      });
      assert.equal(acc.status, 200);
      assert.equal(Boolean(db.getOpportunityById(rpId)?.members?.includes(akash.user.id)), false);
    });

    await check('PATCH /projects/:id blocks mass-assignment of ownership/visibility/members', async () => {
      const created = await reqJson(baseUrl, '/projects', {
        method: 'POST',
        token: akash.token,
        body: { title: 'My Test Project', description: 'Testing allowlist' },
      });
      assert.equal(created.status, 201);
      const pid = created.body.data.id;

      const patch = await reqJson(baseUrl, `/projects/${pid}`, {
        method: 'PATCH',
        token: akash.token,
        body: {
          creatorId: 'usr_admin',
          institutionId: 'inst_evil',
          members: ['usr_admin'],
          progressPercentage: 150,
          title: 'Updated Safely',
        },
      });
      assert.equal(patch.status, 200);
      assert.equal(patch.body.data.title, 'Updated Safely');
      assert.equal(patch.body.data.progress, 100);
      assert.equal(patch.body.data.creatorId, akash.user.id);
      assert.deepEqual(patch.body.data.members, [akash.user.id]);
    });

    await check('PATCH /users/:id blocks unsafe URLs and malformed field types', async () => {
      const jsUrl = await reqJson(baseUrl, `/users/${akash.user.id}`, {
        method: 'PATCH',
        token: akash.token,
        body: { github: 'javascript:alert(1)' },
      });
      assert.equal(jsUrl.status, 400);

      const ftpUrl = await reqJson(baseUrl, `/users/${akash.user.id}`, {
        method: 'PATCH',
        token: akash.token,
        body: { portfolio: 'ftp://evil.example/file' },
      });
      assert.equal(ftpUrl.status, 400);

      const badSkills = await reqJson(baseUrl, `/users/${akash.user.id}`, {
        method: 'PATCH',
        token: akash.token,
        body: { skills: 'not-an-array' },
      });
      assert.equal(badSkills.status, 400);
    });

    await check('Upload and announcement attachment validation block SVG/HTML/JS', async () => {
      const svgUri = `data:image/svg+xml;base64,${Buffer.from('<svg onload=alert(1)></svg>').toString('base64')}`;
      const badUpload = await reqJson(baseUrl, '/upload', {
        method: 'POST',
        token: akash.token,
        body: { name: 'evil.svg', dataUri: svgUri, category: 'general' },
      });
      assert.equal(badUpload.status, 400);

      const ann = await reqJson(baseUrl, '/announcements', {
        method: 'POST',
        token: principal.token,
        body: {
          title: 'Attachment sanitization test',
          description: 'Verifies malicious attachments are stripped',
          category: 'General Notice',
          priority: 'GENERAL',
          targetAudience: 'ALL_STUDENTS',
          attachments: [
            { name: 'xss.svg', url: svgUri, mimeType: 'image/svg+xml', size: 30 },
            { name: 'js.pdf', url: 'javascript:alert(1)', mimeType: 'application/pdf', size: 10 },
          ],
        },
      });
      assert.equal(ann.status, 201);
      assert.equal(ann.body.data.attachments.length, 0);
    });

    await check('GET /institution/students denies students; reviews require collaboration', async () => {
      const studentDir = await reqJson(baseUrl, '/institution/students', { token: akash.token });
      assert.equal(studentDir.status, 403);

      // Find two users who have never collaborated
      const uncollabReview = await reqJson(baseUrl, '/reviews', {
        method: 'POST',
        token: arjun.token,
        body: {
          revieweeId: 'usr_sneha',
          comment: 'Should be rejected without collaboration',
        },
      });
      assert.equal(uncollabReview.status, 403);
      assert.equal(uncollabReview.body.error.code, 'COLLABORATION_REQUIRED');
    });

    await check('POST /conversations/:id/messages handles attachment-only messages and blocks non-participants', async () => {
      const convs = await reqJson(baseUrl, '/conversations', { token: akash.token });
      assert.ok(convs.body.data.length > 0);
      const convId = convs.body.data[0].id;
      const participants: string[] = convs.body.data[0].participants;

      const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      const okMsg = await reqJson(baseUrl, `/conversations/${convId}/messages`, {
        method: 'POST',
        token: akash.token,
        body: {
          attachments: [{ name: 'dot.png', type: 'image/png', url: tinyPng }],
        },
      });
      assert.equal(okMsg.status, 201);

      if (!participants.includes(arjun.user.id)) {
        const denied = await reqJson(baseUrl, `/conversations/${convId}/messages`, {
          method: 'POST',
          token: arjun.token,
          body: { content: 'Sneaking in' },
        });
        assert.equal(denied.status, 403);
      }
    });

    await check('POST /reports accepts Profile.tsx description payload and Events expose banner + Title Case', async () => {
      const rep = await reqJson(baseUrl, '/reports', {
        method: 'POST',
        token: akash.token,
        body: { reportedUserId: priya.user.id, reason: 'Other', description: 'Regression test report' },
      });
      assert.equal(rep.status, 201);

      const evts = await reqJson(baseUrl, '/events', { token: akash.token });
      assert.equal(evts.status, 200);
      assert.ok(evts.body.data.length > 0);
      assert.ok(evts.body.data[0].banner);
      assert.equal(evts.body.data[0].category, 'Hackathon');
    });

    await check('Campus feed batch query succeeds and logout revokes access & refresh tokens', async () => {
      const campus = await reqJson(baseUrl, '/campus', { token: akash.token });
      assert.equal(campus.status, 200);

      const logout = await reqJson(baseUrl, '/auth/logout', {
        method: 'POST',
        token: akash.token,
        cookie: akash.cookie,
      });
      assert.equal(logout.status, 200);

      const meAfter = await reqJson(baseUrl, '/auth/me', { token: akash.token });
      assert.equal(meAfter.status, 401);

      const refreshAfter = await reqJson(baseUrl, '/auth/refresh', {
        method: 'POST',
        cookie: akash.cookie,
      });
      assert.equal(refreshAfter.status, 401);
    });

    await check('Low matches are no longer artificially clamped to 60', async () => {
      const u1 = db.getUserById('usr_akash')!;
      const u2 = { ...db.getUserById('usr_arjun')!, skills: [], interests: [], department: u1.department, availability: 'UNAVAILABLE' as const, stats: { completedProjects: 0, collaborationCount: 0, rating: 0, reviewCount: 0 } };
      const { calculateMatch } = await import('../server/src/services/matchingEngine');
      const result = calculateMatch(u1, u2);
      assert.ok(result.score < 60, `Expected score < 60 for poor match, got ${result.score}`);
    });

    console.log(`\n✅ All ${passed} Phase 1 & 2 security/regression tests passed!\n`);
  } finally {
    io.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    sql.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('\n❌ Security test failed:', err);
  process.exit(1);
});
