import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'campus-ann-test-'));
const tempDataFile = path.join(tempDir, 'seed.json');
fs.copyFileSync(path.join(process.cwd(), '.campus_connect_data.json'), tempDataFile);
process.env.CAMPUS_CONNECT_DATABASE = path.join(tempDir, 'test.sqlite');
process.env.CAMPUS_CONNECT_DATA_FILE = tempDataFile;

const { createApiRouter } = await import('../server/src/routes/api');
const { db } = await import('../server/src/db/store');
const { sql } = await import('../server/src/db/sqlite');
const { processScheduledAndExpiredAnnouncements } = await import('../server/src/services/announcementService');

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
  const json = await res.json();
  return { status: res.status, body: json };
}

async function loginAs(baseUrl: string, email: string, password: string): Promise<string> {
  const res = await reqJson(baseUrl, '/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  assert.equal(res.status, 200, `Login failed for ${email}: ${JSON.stringify(res.body)}`);
  return res.body.data.tokens.accessToken;
}

async function runTests() {
  const app = express();
  app.use(cookieParser());
  app.use(express.json({ limit: '20mb' }));
  app.use('/api', createApiRouter());

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  let passed = 0;
  const check = async (name: string, fn: () => Promise<void>) => {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  };

  try {
    console.log('\nRunning Official Announcements & Circulars Integration Tests...\n');

    // Authenticate existing roles
    const principalToken = await loginAs(baseUrl, 'principal@rvce.edu.in', 'Principal@123');
    const deanRaoToken = await loginAs(baseUrl, 'rajeshwar.rao@rvce.edu.in', 'Faculty@123');
    const hodDharaniToken = await loginAs(baseUrl, 'hod.mca@rvce.edu.in', 'Faculty@123');
    const unauthFacultyToken = await loginAs(baseUrl, 'sunita.raman@rvce.edu.in', 'Faculty@123');
    const studentToken = await loginAs(baseUrl, 'demo.student@rvce.edu.in', 'Student@123');

    await check('Shared demo password cannot bypass stored password verification', async () => {
      const result = await reqJson(baseUrl, '/auth/login', {
        method: 'POST',
        body: { email: 'principal@rvce.edu.in', password: 'password' },
      });
      assert.equal(result.status, 401);
    });

    await check('Public registration rejects privileged roles', async () => {
      for (const role of ['ADMIN', 'COLLEGE_ADMIN', 'FACULTY']) {
        const result = await reqJson(baseUrl, '/auth/register', {
          method: 'POST',
          body: { name: 'Regression Test', email: 'regression@rvce.edu.in', password: 'TestPassword!123', department: 'CSE', role },
        });
        assert.equal(result.status, 403);
        assert.equal(result.body.error.code, 'ROLE_REQUIRES_APPROVAL');
      }
    });

    await check('New student stays pending until an administrator verifies them', async () => {
      const email = 'pending-check@rvce.edu.in';
      const registration = await reqJson(baseUrl, '/auth/register', {
        method: 'POST',
        body: { name: 'Pending Check', email, password: 'StrongPassword!2026', department: 'CSE', usn: '1RV26CS999', role: 'STUDENT' },
      });
      assert.equal(registration.status, 201);
      assert.equal(registration.body.data.user.verified, false);
      assert.equal(registration.body.data.user.verificationStatus, 'PENDING');

      const denied = await reqJson(baseUrl, '/auth/verify-email', { method: 'POST', body: { email } });
      assert.equal(denied.status, 401);

      const approved = await reqJson(baseUrl, '/auth/verify-email', {
        method: 'POST', token: principalToken, body: { email },
      });
      assert.equal(approved.status, 200);
      assert.equal(db.getUserByEmail(email)?.verified, true);
    });

    // Create a temporary foreign-institution user directly in store for cross-institution isolation test
    const nowIso = new Date().toISOString();
    db.createUser({
      id: 'usr_foreign_test',
      name: 'External Campus Student',
      email: 'student@othercollege.edu.in',
      institutionId: 'inst_other_university',
      department: 'Computer Science',
      year: 3,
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
    const foreignToken = await loginAs(baseUrl, 'student@othercollege.edu.in', 'Student@123');

    // 1. Authorization tests
    await check('Unauthorized faculty (Dr. Sunita Raman) cannot create/publish announcements', async () => {
      const res = await reqJson(baseUrl, '/announcements', {
        method: 'POST',
        token: unauthFacultyToken,
        body: {
          title: 'Unauthorized Notice',
          description: 'Should be blocked',
          category: 'General Notice',
          priority: 'GENERAL',
          targetAudience: 'ALL_STUDENTS',
        },
      });
      assert.equal(res.status, 403);
    });

    await check('Students cannot create announcements or access management', async () => {
      const postRes = await reqJson(baseUrl, '/announcements', {
        method: 'POST',
        token: studentToken,
        body: {
          title: 'Student Forged Holiday',
          description: 'Should be blocked',
          category: 'Holiday',
          priority: 'URGENT',
          targetAudience: 'ALL_STUDENTS',
        },
      });
      assert.equal(postRes.status, 403);

      const manageRes = await reqJson(baseUrl, '/announcements?mode=manage', {
        token: studentToken,
      });
      assert.equal(manageRes.status, 403);
    });

    await check('HOD (MCA) cannot publish institution-wide or to unauthorized departments', async () => {
      const instWide = await reqJson(baseUrl, '/announcements', {
        method: 'POST',
        token: hodDharaniToken,
        body: {
          title: 'Campus Holiday by HOD',
          description: 'Not allowed',
          category: 'Holiday',
          priority: 'IMPORTANT',
          targetAudience: 'ALL_STUDENTS',
        },
      });
      assert.equal(instWide.status, 403);

      const wrongDept = await reqJson(baseUrl, '/announcements', {
        method: 'POST',
        token: hodDharaniToken,
        body: {
          title: 'Mechanical Notice by MCA HOD',
          description: 'Not allowed',
          category: 'Academic Notice',
          priority: 'GENERAL',
          targetAudience: 'SPECIFIC_DEPARTMENT',
          departmentIds: ['Mechanical Engineering (ME)'],
        },
      });
      assert.equal(wrongDept.status, 403);
    });

    await check('HOD (MCA) CAN publish department-specific MCA notice', async () => {
      const res = await reqJson(baseUrl, '/announcements', {
        method: 'POST',
        token: hodDharaniToken,
        body: {
          title: 'MCA Lab Schedule Revision',
          description: 'MCA lab timings revised for Semester 2.',
          category: 'Academic Notice',
          priority: 'IMPORTANT',
          targetAudience: 'SPECIFIC_DEPARTMENT',
          departmentIds: ['Master of Computer Applications (MCA)'],
        },
      });
      assert.equal(res.status, 201);
      assert.equal(res.body.data.publisherDesignation, 'HOD');
    });

    await check('Dean Research CAN publish within assigned authority', async () => {
      const res = await reqJson(baseUrl, '/announcements', {
        method: 'POST',
        token: deanRaoToken,
        body: {
          title: 'RVCE Research Symposium Call',
          description: 'Submit abstracts by Friday.',
          category: 'Research & Innovation',
          priority: 'IMPORTANT',
          targetAudience: 'ALL_STUDENTS',
        },
      });
      assert.equal(res.status, 201);
      assert.equal(res.body.data.publisherDesignation, 'Dean Research');
    });

    // 2. Attachment validation (PDF valid vs blocked executable)
    let uploadedAttachment: any;
    await check('PDF circular attachment upload passes magic-byte validation and blocks .exe', async () => {
      const validPdfBase64 = `data:application/pdf;base64,${Buffer.from('%PDF-1.4\n%RVCE Official Circular\n').toString('base64')}`;
      const ok = await reqJson(baseUrl, '/announcements/upload-attachment', {
        method: 'POST',
        token: principalToken,
        body: { name: 'rvce-holiday-circular.pdf', dataUri: validPdfBase64 },
      });
      assert.equal(ok.status, 201);
      assert.equal(ok.body.data.mimeType, 'application/pdf');
      uploadedAttachment = ok.body.data;

      const blocked = await reqJson(baseUrl, '/announcements/upload-attachment', {
        method: 'POST',
        token: principalToken,
        body: { name: 'malware.exe', dataUri: validPdfBase64 },
      });
      assert.equal(blocked.status, 400);
    });

    // 3. Draft -> hidden from students -> Publish -> Notification + Read + Acknowledgement + Analytics
    let holidayAnnId = '';
    await check('Principal creates DRAFT, hidden from students until published', async () => {
      const draftRes = await reqJson(baseUrl, '/announcements', {
        method: 'POST',
        token: principalToken,
        body: {
          title: 'College Holiday Announcement',
          description: 'The college will remain closed on the specified date due to an official institutional holiday.',
          category: 'Holiday',
          priority: 'IMPORTANT',
          targetAudience: 'ALL_STUDENTS',
          attachments: [uploadedAttachment],
          publishMode: 'DRAFT',
          isPinned: true,
          requiresAcknowledgement: true,
        },
      });
      assert.equal(draftRes.status, 201);
      assert.equal(draftRes.body.data.status, 'DRAFT');
      holidayAnnId = draftRes.body.data.id;

      const studentFeedBefore = await reqJson(baseUrl, '/announcements/student/feed', {
        token: studentToken,
      });
      assert.equal(studentFeedBefore.status, 200);
      assert.equal(
        studentFeedBefore.body.data.some((a: any) => a.id === holidayAnnId),
        false,
        'Draft must not appear in student feed'
      );

      // Publish draft
      const pubRes = await reqJson(baseUrl, `/announcements/${holidayAnnId}/publish`, {
        method: 'POST',
        token: principalToken,
        body: {},
      });
      assert.equal(pubRes.status, 200);
      assert.equal(pubRes.body.data.status, 'PUBLISHED');

      // Allow batched setImmediate notification delivery to flush
      await new Promise((r) => setTimeout(r, 80));

      // Verify student received persisted notification with zero duplicates
      const notifs = await reqJson(baseUrl, '/notifications?limit=50', { token: studentToken });
      const matching = notifs.body.data.filter(
        (n: any) => n.relatedAnnouncementId === holidayAnnId
      );
      assert.equal(matching.length, 1, 'Student must receive exactly 1 notification');
      assert.equal(matching[0].title, 'New Official Announcement');
      assert.ok(matching[0].message.includes('Principal has published a new announcement'));
    });

    await check('Foreign institution student cannot see RVCE announcements or access detail', async () => {
      const foreignFeed = await reqJson(baseUrl, '/announcements/student/feed', {
        token: foreignToken,
      });
      assert.equal(foreignFeed.status, 200);
      assert.equal(
        foreignFeed.body.data.some((a: any) => a.id === holidayAnnId),
        false
      );

      const foreignDetail = await reqJson(baseUrl, `/announcements/${holidayAnnId}`, {
        token: foreignToken,
      });
      assert.equal(foreignDetail.status, 403);
    });

    await check('Read tracking and Mandatory Acknowledgement remain strictly separate & deduplicated', async () => {
      const readRes = await reqJson(baseUrl, `/announcements/${holidayAnnId}/read`, {
        method: 'POST',
        token: studentToken,
        body: {},
      });
      assert.equal(readRes.status, 200);

      // Detail must show isRead=true, isAcknowledged=false
      const detailAfterRead = await reqJson(baseUrl, `/announcements/${holidayAnnId}`, {
        token: studentToken,
      });
      assert.equal(detailAfterRead.body.data.isRead, true);
      assert.equal(detailAfterRead.body.data.isAcknowledged, false);

      // Explicit acknowledgement
      const ack1 = await reqJson(baseUrl, `/announcements/${holidayAnnId}/acknowledge`, {
        method: 'POST',
        token: studentToken,
        body: {},
      });
      assert.equal(ack1.status, 200);
      assert.equal(ack1.body.alreadyAcknowledged, false);

      // Duplicate acknowledgement prevented
      const ack2 = await reqJson(baseUrl, `/announcements/${holidayAnnId}/acknowledge`, {
        method: 'POST',
        token: studentToken,
        body: {},
      });
      assert.equal(ack2.status, 200);
      assert.equal(ack2.body.alreadyAcknowledged, true);
    });

    await check('Principal views analytics while Student is denied analytics access', async () => {
      const studentAnalytics = await reqJson(baseUrl, `/announcements/${holidayAnnId}/analytics`, {
        token: studentToken,
      });
      assert.equal(studentAnalytics.status, 403);

      const principalAnalytics = await reqJson(baseUrl, `/announcements/${holidayAnnId}/analytics`, {
        token: principalToken,
      });
      assert.equal(principalAnalytics.status, 200);
      assert.ok(principalAnalytics.body.data.totalTargeted > 0);
      assert.equal(principalAnalytics.body.data.readCount, 1);
      assert.equal(principalAnalytics.body.data.acknowledgedCount, 1);
    });

    // 4. Scheduled publishing & Auto-expiry
    await check('Scheduled announcement stays hidden until publishAt, then auto-publishes & expires', async () => {
      const futureIso = new Date(Date.now() + 60_000).toISOString();
      const schedRes = await reqJson(baseUrl, '/announcements', {
        method: 'POST',
        token: principalToken,
        body: {
          title: 'Scheduled Exam Timetable',
          description: 'Revised semester exam schedule.',
          category: 'Examination',
          priority: 'IMPORTANT',
          targetAudience: 'ALL_STUDENTS',
          publishMode: 'SCHEDULED',
          publishAt: futureIso,
        },
      });
      assert.equal(schedRes.status, 201);
      assert.equal(schedRes.body.data.status, 'SCHEDULED');
      const schedId = schedRes.body.data.id;

      // Not visible before publishAt
      const feedBefore = await reqJson(baseUrl, '/announcements/student/feed', { token: studentToken });
      assert.equal(feedBefore.body.data.some((a: any) => a.id === schedId), false);

      // Simulate time reaching publishAt and invoke scheduler
      db.updateAnnouncement(schedId, { publishAt: new Date(Date.now() - 1000).toISOString() });
      const sweep1 = processScheduledAndExpiredAnnouncements();
      assert.equal(sweep1.publishedCount, 1);
      assert.equal(db.getAnnouncementById(schedId)?.status, 'PUBLISHED');

      // Simulate expiry elapsing and invoke scheduler
      db.updateAnnouncement(schedId, { expiresAt: new Date(Date.now() - 1000).toISOString() });
      const sweep2 = processScheduledAndExpiredAnnouncements();
      assert.equal(sweep2.expiredCount, 1);
      assert.equal(db.getAnnouncementById(schedId)?.status, 'EXPIRED');
    });

    // 5. Cancel (requiring reason for Important/Urgent) & Archive
    await check('Cancelling published Important notice requires reason, then transitions cleanly to CANCELLED and ARCHIVED', async () => {
      const noReason = await reqJson(baseUrl, `/announcements/${holidayAnnId}/cancel`, {
        method: 'POST',
        token: principalToken,
        body: {},
      });
      assert.equal(noReason.status, 400);

      const cancelled = await reqJson(baseUrl, `/announcements/${holidayAnnId}/cancel`, {
        method: 'POST',
        token: principalToken,
        body: { reason: 'Superseded by updated calendar circular' },
      });
      assert.equal(cancelled.status, 200);
      assert.equal(cancelled.body.data.status, 'CANCELLED');

      const archived = await reqJson(baseUrl, `/announcements/${holidayAnnId}/archive`, {
        method: 'POST',
        token: principalToken,
        body: {},
      });
      assert.equal(archived.status, 200);
      assert.equal(archived.body.data.status, 'ARCHIVED');
    });

    // 6. Grant & Revoke publisher permissions dynamically with audit log
    await check('Principal grants Examination Controller authority to Dr. Sunita Raman, then revokes it', async () => {
      const grant = await reqJson(baseUrl, '/announcements/publishers', {
        method: 'POST',
        token: principalToken,
        body: {
          userId: 'usr_prof_raman',
          designation: 'Examination Controller',
        },
      });
      assert.equal(grant.status, 201);
      const pubRecordId = grant.body.data.id;

      // Allowed: Examination notice
      const examPost = await reqJson(baseUrl, '/announcements', {
        method: 'POST',
        token: unauthFacultyToken,
        body: {
          title: 'SEE Exam Postponement Notice',
          description: 'Exam postponed by 48 hours.',
          category: 'Examination',
          priority: 'URGENT',
          targetAudience: 'ALL_STUDENTS',
        },
      });
      assert.equal(examPost.status, 201);
      assert.equal(examPost.body.data.publisherDesignation, 'Examination Controller');

      // Disallowed category: Holiday (outside Examination Controller allowed categories)
      const holidayBlocked = await reqJson(baseUrl, '/announcements', {
        method: 'POST',
        token: unauthFacultyToken,
        body: {
          title: 'Holiday Notice by Exam Controller',
          description: 'Should be rejected by category authority',
          category: 'Holiday',
          priority: 'GENERAL',
          targetAudience: 'ALL_STUDENTS',
        },
      });
      assert.equal(holidayBlocked.status, 403);

      // Revoke permission
      const revoke = await reqJson(baseUrl, `/announcements/publishers/${pubRecordId}`, {
        method: 'DELETE',
        token: principalToken,
      });
      assert.equal(revoke.status, 200);

      // Now blocked again
      const afterRevoke = await reqJson(baseUrl, '/announcements', {
        method: 'POST',
        token: unauthFacultyToken,
        body: {
          title: 'Exam Notice After Revoke',
          description: 'Should fail',
          category: 'Examination',
          priority: 'GENERAL',
          targetAudience: 'ALL_STUDENTS',
        },
      });
      assert.equal(afterRevoke.status, 403);
    });

    console.log(`\n✅ All ${passed} Official Announcements & Circulars tests passed!\n`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    sql.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('\n❌ Test failed:', err);
  process.exit(1);
});
