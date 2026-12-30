import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { io as socketClient } from 'socket.io-client';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { Server as SocketIOServer } from 'socket.io';

// Run strictly against an isolated temp SQLite database before importing server store
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-load-test-'));
const tempDbPath = path.join(tempDir, 'load-test.sqlite');
process.env.CAMPUS_CONNECT_DATABASE = tempDbPath;
process.env.NODE_ENV = 'test';
process.env.ALLOWED_EMAIL_DOMAIN = 'rvce.edu.in';
process.env.JWT_ACCESS_SECRET = 'load_test_access_secret_key_at_least_32_chars_long';
process.env.JWT_REFRESH_SECRET = 'load_test_refresh_secret_key_at_least_32_chars_long';

const TINY_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

interface TierResult {
  tier: string;
  concurrency: number;
  requests: number;
  errors: number;
  errorRatePct: number;
  durationMs: number;
  rps: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
}

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Math.round(sorted[idx] * 10) / 10;
}

function summarize(tier: string, concurrency: number, latencies: number[], errors: number, durationMs: number): TierResult {
  const sorted = [...latencies].sort((a, b) => a - b);
  const requests = latencies.length + errors;
  return {
    tier,
    concurrency,
    requests,
    errors,
    errorRatePct: requests ? Math.round((errors / requests) * 1000) / 10 : 0,
    durationMs: Math.round(durationMs),
    rps: durationMs > 0 ? Math.round((requests / (durationMs / 1000)) * 10) / 10 : 0,
    p50Ms: percentile(sorted, 50),
    p95Ms: percentile(sorted, 95),
    p99Ms: percentile(sorted, 99),
    maxMs: sorted.length ? Math.round(sorted[sorted.length - 1] * 10) / 10 : 0,
  };
}

async function runPool<T>(items: T[], concurrency: number, worker: (item: T, idx: number) => Promise<void>) {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const i = cursor++;
      if (i >= items.length) break;
      await worker(items[i], i);
    }
  });
  await Promise.all(runners);
}

async function timedFetch(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; ms: number; body?: any }> {
  const t0 = performance.now();
  try {
    const res = await fetch(url, init);
    const ms = performance.now() - t0;
    let body: any;
    try {
      body = await res.json();
    } catch {
      body = undefined;
    }
    return { ok: res.ok, status: res.status, ms, body };
  } catch {
    return { ok: false, status: 0, ms: performance.now() - t0 };
  }
}

async function main() {
  const { db } = await import('../server/src/db/store');
  const { checkDatabaseHealth, closeDatabase, sql } = await import('../server/src/db/sqlite');
  const { generateTokens, hashPassword } = await import('../server/src/utils/auth');
  const { setupSockets } = await import('../server/src/sockets/socketHandler');
  const { createApiRouter } = await import('../server/src/routes/api');

  // Pre-seed 250 verified students sharing one bcrypt hash for fast setup
  const sharedPassword = 'LoadTestStudent!2026';
  const sharedHash = hashPassword(sharedPassword);
  const studentIds: string[] = [];
  const studentTokens: string[] = [];
  const now = new Date().toISOString();

  for (let i = 0; i < 250; i++) {
    const id = `usr_load_${i}`;
    const email = `load.student${i}@rvce.edu.in`;
    db.createUser({
      id,
      name: `Load Student ${i}`,
      email,
      institutionId: 'inst_rvce',
      studentId: `1RV26CS${String(i).padStart(3, '0')}`,
      usn: `1RV26CS${String(i).padStart(3, '0')}`,
      department: 'CSE',
      year: (i % 4) + 1,
      avatar: '',
      bio: 'Load test student',
      skills: ['TypeScript', 'Node.js'],
      interests: [],
      languages: ['English'],
      availability: 'AVAILABLE',
      verified: true,
      verificationStatus: 'VERIFIED',
      emailVerified: true,
      emailVerifiedAt: now,
      role: 'STUDENT',
      status: 'ACTIVE',
      lastSeen: now,
      createdAt: now,
      updatedAt: now,
      stats: { completedProjects: 0, collaborationCount: 0, rating: 0, reviewCount: 0 },
      passwordHash: sharedHash,
      sessionVersion: 0,
    } as any);
    studentIds.push(id);
  }

  // Create conversation between student 0 and student 1 for Socket.IO chat test
  const convId = 'conv_load_test';
  db.createConversation({
    id: convId,
    participants: [studentIds[0], studentIds[1]],
    createdAt: now,
    updatedAt: now,
    unreadCount: {},
  } as any);

  const adminUser = db.getUsers().find((u) => u.role === 'ADMIN' || u.role === 'COLLEGE_ADMIN');
  assert.ok(adminUser, 'Admin user must exist in test DB');
  const adminToken = generateTokens(adminUser.id).accessToken;

  for (const id of studentIds) {
    studentTokens.push(generateTokens(id).accessToken);
  }

  // Boot real Express + Socket.IO server on ephemeral local port
  const app = express();
  const server = http.createServer(app);
  app.use(cors({ origin: true, credentials: true }));
  app.use(cookieParser());
  app.use('/api/upload', express.json({ limit: '15mb' }));
  app.use(express.json({ limit: '3mb' }));
  app.get('/api/health/ready', (_req, res) => {
    const h = checkDatabaseHealth();
    res.status(db.isReady && h.ok ? 200 : 503).json({ status: h.ok ? 'ready' : 'not_ready', ...h });
  });
  const io = new SocketIOServer(server, { cors: { origin: true, credentials: true } });
  const socketManager = setupSockets(io);
  app.use('/api', createApiRouter(socketManager));

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as any;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const results: TierResult[] = [];
  const tiers = [50, 100, 250];

  try {
    console.log(`Load test server running at ${baseUrl} (isolated SQLite DB)\n`);

    // 1. Concurrent authenticated reads across 50, 100, 250 students
    for (const c of tiers) {
      const latencies: number[] = [];
      let errors = 0;
      const t0 = performance.now();
      const tasks = Array.from({ length: c }, (_, i) => i);
      await runPool(tasks, c, async (idx) => {
        const token = studentTokens[idx];
        const endpoints = ['/api/health/ready', '/api/campus', '/api/announcements/student/feed', '/api/notifications'];
        const url = `${baseUrl}${endpoints[idx % endpoints.length]}`;
        const r = await timedFetch(url, { headers: { Authorization: `Bearer ${token}` } });
        if (r.ok) latencies.push(r.ms);
        else errors++;
      });
      results.push(summarize(`Authenticated Reads (${c})`, c, latencies, errors, performance.now() - t0));
    }

    // 2. Concurrent logins (bcrypt cost 10 CPU bound) across 50 and 100 students
    for (const c of [50, 100]) {
      const latencies: number[] = [];
      let errors = 0;
      const t0 = performance.now();
      const tasks = Array.from({ length: c }, (_, i) => i);
      await runPool(tasks, c, async (idx) => {
        const r = await timedFetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: `load.student${idx}@rvce.edu.in`, password: sharedPassword }),
        });
        if (r.ok && r.body?.data?.tokens?.accessToken) latencies.push(r.ms);
        else errors++;
      });
      results.push(summarize(`Concurrent Logins (${c})`, c, latencies, errors, performance.now() - t0));
    }

    // 3. Mixed campus feed posts (with PNG image) + image upload + concurrent reads
    {
      const c = 50;
      const latencies: number[] = [];
      let errors = 0;
      const t0 = performance.now();
      const tasks = Array.from({ length: c }, (_, i) => i);
      await runPool(tasks, c, async (idx) => {
        const token = studentTokens[idx];
        let r;
        if (idx % 5 === 0) {
          r = await timedFetch(`${baseUrl}/api/campus`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({
              kind: 'Achievement',
              title: `Load Post ${idx}`,
              body: 'Testing concurrent SQLite feed writes with tiny PNG.',
              media: TINY_PNG_DATA_URI,
            }),
          });
        } else if (idx % 5 === 1) {
          r = await timedFetch(`${baseUrl}/api/upload`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({
              name: `load-${idx}.png`,
              dataUri: TINY_PNG_DATA_URI,
              category: 'avatar',
            }),
          });
        } else {
          r = await timedFetch(`${baseUrl}/api/campus`, { headers: { Authorization: `Bearer ${token}` } });
        }
        if (r.ok) latencies.push(r.ms);
        else errors++;
      });
      results.push(summarize('Mixed Feed/Upload/Read (50)', c, latencies, errors, performance.now() - t0));
    }

    // 4. Announcement dispatch while students read feed
    {
      const latencies: number[] = [];
      let errors = 0;
      const t0 = performance.now();
      const publishPromise = timedFetch(`${baseUrl}/api/announcements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          title: 'Load Test Official Circular',
          summary: 'Verifying concurrent announcement dispatch.',
          content: 'Verifying concurrent announcement dispatch and student reads under load.',
          category: 'GENERAL',
          priority: 'NORMAL',
          status: 'PUBLISHED',
          audience: { scope: 'ALL_STUDENTS' },
        }),
      });
      const readPromises = Array.from({ length: 50 }, (_, idx) =>
        timedFetch(`${baseUrl}/api/announcements/student/feed`, {
          headers: { Authorization: `Bearer ${studentTokens[idx]}` },
        })
      );
      const all = await Promise.all([publishPromise, ...readPromises]);
      for (const r of all) {
        if (r.ok) latencies.push(r.ms);
        else {
          errors++;
          console.error('Announcement tier error:', r.status, JSON.stringify(r.body));
        }
      }
      results.push(summarize('Announcement Dispatch + 50 Reads', 51, latencies, errors, performance.now() - t0));
    }

    // 5. Socket.IO chat burst (20 messages with live delivery & notification verification)
    {
      const sender = socketClient(baseUrl, { auth: { token: studentTokens[0] }, transports: ['websocket'] });
      const receiver = socketClient(baseUrl, { auth: { token: studentTokens[1] }, transports: ['websocket'] });
      await Promise.all([
        new Promise<void>((res, rej) => { sender.once('connect', () => res()); sender.once('connect_error', rej); }),
        new Promise<void>((res, rej) => { receiver.once('connect', () => res()); receiver.once('connect_error', rej); }),
      ]);
      receiver.emit('conversation:join', convId);
      sender.emit('conversation:join', convId);
      await new Promise((r) => setTimeout(r, 100));

      const messageCount = 20;
      const seenMsgIds = new Set<string>();
      let notifsReceived = 0;
      const latencies: number[] = [];
      let errors = 0;
      const sentTimes = new Map<string, number>();

      const donePromise = new Promise<void>((resolve) => {
        receiver.on('message:new', (msg: any) => {
          if (!seenMsgIds.has(msg.id)) {
            seenMsgIds.add(msg.id);
            const t0 = sentTimes.get(msg.content);
            if (t0 !== undefined) latencies.push(performance.now() - t0);
            if (seenMsgIds.size >= messageCount) resolve();
          }
        });
        receiver.on('notification:new', () => {
          notifsReceived++;
        });
        setTimeout(resolve, 10_000);
      });

      const burstStart = performance.now();
      for (let i = 0; i < messageCount; i++) {
        const text = `load-msg-${i}`;
        sentTimes.set(text, performance.now());
        sender.emit('message:send', { conversationId: convId, content: text });
      }
      await donePromise;
      const durationMs = performance.now() - burstStart;
      errors = messageCount - seenMsgIds.size;
      sender.close();
      receiver.close();
      results.push(summarize('Socket.IO Chat Burst (20 msgs)', 2, latencies, errors, durationMs));
      console.log(`Socket.IO notifications delivered: ${notifsReceived}/${messageCount}`);
    }

    // 6. Verify SQLite integrity after all load tiers
    const integrity = String((sql.prepare('PRAGMA integrity_check').get() as any)?.integrity_check || 'unknown');
    assert.equal(integrity, 'ok', `SQLite integrity check failed: ${integrity}`);

    const mem = process.memoryUsage();
    console.log('\n=== Load Test Results ===');
    console.table(results);
    console.log(
      JSON.stringify(
        {
          sqliteIntegrity: integrity,
          memoryMB: {
            rss: Math.round(mem.rss / 1024 / 1024),
            heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
            heapTotal: Math.round(mem.heapTotal / 1024 / 1024),
          },
          dbSizeKB: Math.round(fs.statSync(tempDbPath).size / 1024),
        },
        null,
        2
      )
    );
  } finally {
    io.close();
    server.close();
    closeDatabase();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('Load test failed:', err);
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
  process.exit(1);
});
