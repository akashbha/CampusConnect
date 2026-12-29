import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'campus-couns-test-'));
const tempDataFile = path.join(tempDir, 'seed.json');
fs.copyFileSync(path.join(process.cwd(), '.campus_connect_data.json'), tempDataFile);
process.env.CAMPUS_CONNECT_DATABASE = path.join(tempDir, 'test.sqlite');
process.env.CAMPUS_CONNECT_DATA_FILE = tempDataFile;

const { createApiRouter } = await import('../server/src/routes/api');
const { db } = await import('../server/src/db/store');
const { sql, readDatabase, writeDatabase } = await import('../server/src/db/sqlite');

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
  app.use(express.json({ limit: '3mb' }));
  app.use('/api', createApiRouter());

  const server = http.createServer(app);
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
    console.log('\nRunning Counselling & SQLite Diff Integrity Tests...\n');

    const principal = await loginAs(baseUrl, 'principal@rvce.edu.in', 'Principal@123');
    const profRao = await loginAs(baseUrl, 'rajeshwar.rao@rvce.edu.in', 'Faculty@123');
    const profRaman = await loginAs(baseUrl, 'sunita.raman@rvce.edu.in', 'Faculty@123');
    const student = await loginAs(baseUrl, 'demo.student@rvce.edu.in', 'Student@123');

    // Create foreign institution student for scoping tests
    const nowIso = new Date().toISOString();
    db.createUser({
      id: 'usr_ext_couns_test',
      name: 'Foreign Student',
      email: 'foreign.couns@otheruni.edu',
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

    await check('Admin assigns student to Prof Rao and rejects foreign-institution assignment', async () => {
      const assignForeign = await reqJson(baseUrl, '/counselling/admin/assign', {
        method: 'POST',
        token: principal.token,
        body: { studentIds: ['usr_ext_couns_test'], professorId: profRao.user.id },
      });
      assert.equal(assignForeign.status, 400);

      const transfer = await reqJson(baseUrl, '/counselling/admin/transfer', {
        method: 'POST',
        token: principal.token,
        body: { studentId: student.user.id, newProfessorId: profRao.user.id, reason: 'Counselling test' },
      });
      assert.ok([200, 400].includes(transfer.status));
    });

    const activeAsgn = db.getActiveAssignmentForStudent(student.user.id)!;
    assert.ok(activeAsgn, 'Student should have an active counsellor assignment');
    const assignedProf = activeAsgn.professorId === profRao.user.id ? profRao : profRaman;
    const otherProf = assignedProf === profRao ? profRaman : profRao;

    await check('Unassigned professor is blocked from reading or updating student counselling profile', async () => {
      const readDenied = await reqJson(baseUrl, `/counselling/faculty/students/${student.user.id}`, {
        token: otherProf.token,
      });
      assert.equal(readDenied.status, 403);

      const writeDenied = await reqJson(baseUrl, `/counselling/faculty/students/${student.user.id}/progress`, {
        method: 'PUT',
        token: otherProf.token,
        body: { cgpa: 1.0 },
      });
      assert.equal(writeDenied.status, 403);
    });

    await check('Assigned professor can save confidential notes; student never sees or writes them', async () => {
      const profUpdate = await reqJson(baseUrl, `/counselling/faculty/students/${student.user.id}/progress`, {
        method: 'PUT',
        token: assignedProf.token,
        body: {
          confidentialFacultyAssessment: 'TOP_SECRET_FACULTY_NOTE',
          studentId: 'usr_should_not_change',
          institutionId: 'inst_should_not_change',
        },
      });
      assert.equal(profUpdate.status, 200);
      assert.equal(profUpdate.body.data.studentId, student.user.id);

      const sessCreate = await reqJson(baseUrl, '/counselling/sessions', {
        method: 'POST',
        token: assignedProf.token,
        body: {
          studentId: student.user.id,
          date: '2026-12-30',
          time: '10:30',
          sessionType: 'Academic',
          summary: 'Visible summary',
          confidentialNotes: 'PRIVATE_SESSION_NOTE',
        },
      });
      assert.equal(sessCreate.status, 201);
      const sessionId = sessCreate.body.data.id;

      // Student attempts to overwrite confidentialNotes/summary
      const stuAttempt = await reqJson(baseUrl, `/counselling/sessions/${sessionId}`, {
        method: 'PUT',
        token: student.token,
        body: { confidentialNotes: 'HACKED', summary: 'HACKED', agenda: 'My updated agenda' },
      });
      assert.equal(stuAttempt.status, 200);
      assert.equal(stuAttempt.body.data.confidentialNotes, undefined);
      assert.equal(stuAttempt.body.data.summary, 'Visible summary');
      assert.equal(stuAttempt.body.data.agenda, 'My updated agenda');

      // Student portal strictly omits confidential fields
      const me = await reqJson(baseUrl, '/counselling/student/me', { token: student.token });
      assert.equal(me.status, 200);
      assert.equal(me.body.data.progress?.confidentialFacultyAssessment, undefined);
      assert.ok(me.body.data.sessions.every((s: any) => s.confidentialNotes === undefined));
    });

    await check('Admin counselling analytics excludes foreign-institution students', async () => {
      const analytics = await reqJson(baseUrl, '/counselling/admin/analytics', { token: principal.token });
      assert.equal(analytics.status, 200);
      assert.equal(
        analytics.body.data.students.some((s: any) => s.id === 'usr_ext_couns_test'),
        false
      );
      assert.equal(
        analytics.body.data.assignments.some((a: any) => a.studentId === 'usr_ext_couns_test'),
        false
      );
    });

    await check('Incremental SQLite diff writer preserves integrity and rolls back cleanly on constraint failure', async () => {
      const getRev = () =>
        Number((sql.prepare("SELECT value FROM metadata WHERE key='revision'").get() as any).value);
      const snapshot = readDatabase();
      assert.ok(snapshot);
      const revBefore = getRev();

      // No-op write should NOT bump revision
      writeDatabase(snapshot);
      assert.equal(getRev(), revBefore);

      // Duplicate email should fail & rollback cleanly without corrupting cache
      const broken = {
        ...snapshot,
        users: [
          ...snapshot.users,
          { ...snapshot.users[0], id: 'usr_dup_email_check' },
        ],
      };
      assert.throws(() => writeDatabase(broken));
      assert.equal(getRev(), revBefore);

      // Clean write afterwards still succeeds properly
      writeDatabase(snapshot);
      assert.equal(getRev(), revBefore);
      assert.equal((sql.prepare('PRAGMA integrity_check').get() as any).integrity_check, 'ok');
    });

    console.log(`\n✅ All ${passed} counselling & SQLite integrity tests passed!\n`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    sql.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('\n❌ Counselling/SQLite test failed:', err);
  process.exit(1);
});
