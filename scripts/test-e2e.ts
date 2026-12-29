import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { Server as SocketIOServer } from 'socket.io';
import { io as ioClient } from 'socket.io-client';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'campus-e2e-test-'));
const tempDataFile = path.join(tempDir, 'seed.json');
fs.copyFileSync(path.join(process.cwd(), '.campus_connect_data.json'), tempDataFile);
process.env.CAMPUS_CONNECT_DATABASE = path.join(tempDir, 'test.sqlite');
process.env.CAMPUS_CONNECT_DATA_FILE = tempDataFile;

const { createApiRouter } = await import('../server/src/routes/api');
const { setupSockets } = await import('../server/src/sockets/socketHandler');
const { db } = await import('../server/src/db/store');
const { sql } = await import('../server/src/db/sqlite');

async function reqJson(
  baseUrl: string,
  endpoint: string,
  options: { method?: string; token?: string; body?: any } = {}
) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  const res = await fetch(`${baseUrl}/api${endpoint}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

async function loginAs(baseUrl: string, email: string, password: string) {
  const res = await reqJson(baseUrl, '/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  assert.equal(res.status, 200, `Login failed for ${email}`);
  return {
    token: res.body.data.tokens.accessToken as string,
    user: res.body.data.user,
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
    console.log('\nRunning Full-Stack End-to-End Walkthrough Tests...\n');

    const studentA = await loginAs(baseUrl, 'demo.student@rvce.edu.in', 'Student@123');
    const studentB = await loginAs(baseUrl, 'priya.sharma@rvce.edu.in', 'Student@123');
    const faculty = await loginAs(baseUrl, 'rajeshwar.rao@rvce.edu.in', 'Faculty@123');
    const principal = await loginAs(baseUrl, 'principal@rvce.edu.in', 'Principal@123');
    const admin = await loginAs(baseUrl, 'admin@campusconnect.edu', 'Admin@123');

    await check('Student portal API contracts (dashboard, discover, matches, events, profile, announcements, counsellor)', async () => {
      const [usersRes, matchesRes, oppsRes, evtsRes, profRes, annRes, feedRes, counsRes, notifsRes] =
        await Promise.all([
          reqJson(baseUrl, '/users?limit=100', { token: studentA.token }),
          reqJson(baseUrl, '/matches', { token: studentA.token }),
          reqJson(baseUrl, '/opportunities?limit=100', { token: studentA.token }),
          reqJson(baseUrl, '/events', { token: studentA.token }),
          reqJson(baseUrl, `/users/${studentB.user.id}`, { token: studentA.token }),
          reqJson(baseUrl, '/announcements', { token: studentA.token }),
          reqJson(baseUrl, '/announcements/student/feed', { token: studentA.token }),
          reqJson(baseUrl, '/counselling/student/me', { token: studentA.token }),
          reqJson(baseUrl, '/notifications', { token: studentA.token }),
        ]);

      assert.equal(usersRes.status, 200);
      assert.ok(usersRes.body.data.length > 20, 'limit=100 should return more than default page of 20 users');
      assert.equal(matchesRes.status, 200);
      assert.ok(matchesRes.body.data.length > 0);
      assert.equal(oppsRes.status, 200);
      assert.equal(evtsRes.status, 200);
      assert.ok(evtsRes.body.data.every((e: any) => Boolean(e.banner)));
      assert.equal(profRes.status, 200);
      assert.equal(annRes.status, 200);
      assert.equal(feedRes.status, 200);
      assert.equal(counsRes.status, 200);
      assert.equal(notifsRes.status, 200);
    });

    await check('Event join persists isRegistered across reload', async () => {
      const evtsBefore = await reqJson(baseUrl, '/events', { token: studentB.token });
      const target = evtsBefore.body.data.find((e: any) => !e.isRegistered);
      assert.ok(target, 'Expected at least one unregistered event for studentB');
      const join = await reqJson(baseUrl, `/events/${target.id}/join`, {
        method: 'POST',
        token: studentB.token,
      });
      assert.equal(join.status, 200);
      const evtsAfter = await reqJson(baseUrl, '/events', { token: studentB.token });
      const reloaded = evtsAfter.body.data.find((e: any) => e.id === target.id);
      assert.equal(reloaded?.isRegistered, true);
    });

    await check('GET /api/users?role=STUDENT filters out faculty and college admins', async () => {
      const res = await reqJson(baseUrl, '/users?role=STUDENT&limit=100', { token: faculty.token });
      assert.equal(res.status, 200);
      assert.ok(res.body.data.length > 0);
      assert.ok(res.body.data.every((u: any) => u.role === 'STUDENT'));
    });

    await check('Faculty & Institution portal API contracts load cleanly', async () => {
      const [facDash, facReqs, facProjs, instDepts, instMetrics, instCouns, annAuth] = await Promise.all([
        reqJson(baseUrl, '/counselling/faculty/dashboard', { token: faculty.token }),
        reqJson(baseUrl, '/requests', { token: faculty.token }),
        reqJson(baseUrl, '/projects', { token: faculty.token }),
        reqJson(baseUrl, '/departments', { token: principal.token }),
        reqJson(baseUrl, '/institution/metrics', { token: principal.token }),
        reqJson(baseUrl, '/counselling/admin/analytics', { token: principal.token }),
        reqJson(baseUrl, '/announcements/my-authority', { token: principal.token }),
      ]);
      for (const r of [facDash, facReqs, facProjs, instDepts, instMetrics, instCouns, annAuth]) {
        assert.equal(r.status, 200);
      }
      assert.equal(annAuth.body.data.canAccessManagement, true);
    });

    await check('Admin stats chart shape matches Admin.tsx and reports are institution-scoped', async () => {
      const nowIso = new Date().toISOString();
      db.createUser({
        id: 'usr_ext_e2e_rep',
        name: 'External Reporter',
        email: 'ext.reporter@otheruni.edu',
        institutionId: 'inst_other_uni',
        department: 'CSE',
        year: 2,
        avatar: '',
        bio: '',
        skills: [],
        interests: [],
        languages: ['English'],
        availability: 'AVAILABLE',
        verified: true,
        role: 'STUDENT',
        status: 'ACTIVE',
        lastSeen: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
        passwordHash: (db.getUserById('usr_akash') as any).passwordHash,
      } as any);
      db.createReport({
        id: 'rep_ext_e2e',
        reporterId: 'usr_ext_e2e_rep',
        reason: 'Spam',
        description: 'Foreign campus report',
        status: 'PENDING',
        createdAt: nowIso,
      });

      const statsRes = await reqJson(baseUrl, '/admin/stats', { token: admin.token });
      assert.equal(statsRes.status, 200);
      assert.ok(Array.isArray(statsRes.body.data.departmentDistribution));
      assert.ok(typeof statsRes.body.data.departmentDistribution[0].name === 'string');
      assert.ok(typeof statsRes.body.data.departmentDistribution[0].students === 'number');

      const principalReports = await reqJson(baseUrl, '/reports', { token: principal.token });
      assert.equal(principalReports.status, 200);
      assert.equal(principalReports.body.data.some((r: any) => r.id === 'rep_ext_e2e'), false);

      const superReports = await reqJson(baseUrl, '/reports', { token: admin.token });
      assert.equal(superReports.status, 200);
      assert.equal(superReports.body.data.some((r: any) => r.id === 'rep_ext_e2e'), true);

      const principalAdminUsers = await reqJson(baseUrl, '/admin/users', { token: principal.token });
      assert.equal(principalAdminUsers.status, 200);
      assert.ok(principalAdminUsers.body.data.length > 20);
      assert.equal(principalAdminUsers.body.data.some((u: any) => u.id === 'usr_ext_e2e_rep'), false);
    });

    await check('Two-client Socket.IO live chat: join, typing, message delivery, and read receipt', async () => {
      const convs = await reqJson(baseUrl, '/conversations', { token: studentA.token });
      const sharedConv = convs.body.data.find((c: any) => c.participants.includes(studentB.user.id));
      assert.ok(sharedConv, 'Expected a shared conversation between Akash and Priya');
      const convId = sharedConv.id;

      const sA = ioClient(baseUrl, { auth: { token: studentA.token }, reconnection: false });
      const sB = ioClient(baseUrl, { auth: { token: studentB.token }, reconnection: false });

      try {
        await Promise.all([
          new Promise<void>((resolve, reject) => {
            sA.once('connect', resolve);
            sA.once('connect_error', reject);
          }),
          new Promise<void>((resolve, reject) => {
            sB.once('connect', resolve);
            sB.once('connect_error', reject);
          }),
        ]);

        sA.emit('conversation:join', convId);
        sB.emit('conversation:join', convId);
        await new Promise((r) => setTimeout(r, 50));

        const typingPromise = new Promise<any>((resolve) => {
          sB.once('typing:status', resolve);
        });
        sA.emit('typing:start', { conversationId: convId });
        const typingEvent = await typingPromise;
        assert.equal(typingEvent.isTyping, true);
        assert.equal(typingEvent.userId, studentA.user.id);

        const uniqueText = `E2E ping ${Date.now()}`;
        const msgPromise = new Promise<any>((resolve) => {
          sB.once('message:new', resolve);
        });
        sA.emit('message:send', { conversationId: convId, content: uniqueText });
        const received = await msgPromise;
        assert.equal(received.content, uniqueText);
        assert.equal(received.sender?.passwordHash, undefined);

        const readPromise = new Promise<any>((resolve) => {
          sA.once('message:read_update', resolve);
        });
        sB.emit('message:read', { conversationId: convId });
        const readEvt = await readPromise;
        assert.equal(readEvt.readerId, studentB.user.id);
        assert.ok(readEvt.readAt);

        // Verify persisted message has readAt populated
        const msgs = await reqJson(baseUrl, `/conversations/${convId}/messages`, { token: studentA.token });
        const saved = msgs.body.data.find((m: any) => m.id === received.id);
        assert.ok(saved?.readAt, 'Persisted message should have readAt set after read receipt');
      } finally {
        sA.disconnect();
        sB.disconnect();
      }
    });

    await check('Campus Life controls endpoints return 200', async () => {
      const [feed, people, blocks, prefs, reps] = await Promise.all([
        reqJson(baseUrl, '/campus', { token: studentA.token }),
        reqJson(baseUrl, '/campus/people', { token: studentA.token }),
        reqJson(baseUrl, '/campus/blocks', { token: studentA.token }),
        reqJson(baseUrl, '/campus/preferences', { token: studentA.token }),
        reqJson(baseUrl, '/campus/reports', { token: principal.token }),
      ]);
      for (const r of [feed, people, blocks, prefs, reps]) assert.equal(r.status, 200);
    });

    await check('Dashboard audit regressions: project status normalization, admin stats accuracy, counselling config & session guards', async () => {
      // 1. Title Case status "Recruiting" from ProfessorDashboard normalizes to "RECRUITING"
      const created = await reqJson(baseUrl, '/projects', {
        method: 'POST',
        token: faculty.token,
        body: {
          title: 'Regression Check Research Project',
          description: 'Verifies status normalization',
          status: 'Recruiting',
          progressPercentage: 20,
        },
      });
      assert.equal(created.status, 201);
      assert.equal(created.body.data.status, 'RECRUITING');
      const filtered = await reqJson(baseUrl, '/projects?status=RECRUITING', { token: faculty.token });
      assert.ok(filtered.body.data.some((p: any) => p.id === created.body.data.id));
      await reqJson(baseUrl, `/projects/${created.body.data.id}`, { method: 'DELETE', token: faculty.token });

      // 2. Admin stats totalStudents counts only STUDENT role (not faculty/admin)
      const [statsRes, usersRes] = await Promise.all([
        reqJson(baseUrl, '/admin/stats', { token: admin.token }),
        reqJson(baseUrl, '/admin/users', { token: admin.token }),
      ]);
      const actualStudents = usersRes.body.data.filter((u: any) => u.role === 'STUDENT').length;
      assert.equal(statsRes.body.data.totalStudents, actualStudents);

      // 3. Counselling max capacity rejects negative/out-of-range values
      const negRes = await reqJson(baseUrl, '/counselling/admin/config', {
        method: 'PUT',
        token: principal.token,
        body: { maxStudentsPerProfessor: -5 },
      });
      assert.equal(negRes.status, 400);
      const hugeRes = await reqJson(baseUrl, '/counselling/admin/config', {
        method: 'PUT',
        token: principal.token,
        body: { maxStudentsPerProfessor: 99 },
      });
      assert.equal(hugeRes.status, 400);

      // 4. Admins cannot bypass assigned-professor rules to schedule sessions
      const adminSess = await reqJson(baseUrl, '/counselling/sessions', {
        method: 'POST',
        token: principal.token,
        body: {
          studentId: studentA.user.id,
          date: '2027-02-01',
          time: '10:00',
          sessionType: 'Academic Review',
        },
      });
      assert.equal(adminSess.status, 403);
    });

    console.log(`\n✅ All ${passed} full-stack E2E walkthrough tests passed!\n`);
  } finally {
    io.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    sql.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('\n❌ E2E walkthrough failed:', err);
  process.exit(1);
});
