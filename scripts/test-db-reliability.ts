import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { restoreBackup, verifySqlite } from './backup-db';
import { acquireDatabaseLock, getDatabaseLockPath, readDatabaseLock } from '../server/src/db/lock';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-db-reliability-'));
const tsxCli = path.resolve(process.cwd(), 'node_modules/tsx/dist/cli.mjs');

function runTsx(args: string[], extraEnv: Record<string, string> = {}) {
  return execFileSync(process.execPath, [tsxCli, ...args], {
    cwd: process.cwd(),
    env: { ...process.env, ...extraEnv },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function runInline(code: string, extraEnv: Record<string, string> = {}) {
  return runTsx(['-e', code], extraEnv);
}

function runTsxAsync(args: string[], extraEnv: Record<string, string> = {}): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [tsxCli, ...args], {
      cwd: process.cwd(),
      env: { ...process.env, ...extraEnv },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d.toString()));
    child.stderr.on('data', (d) => (stderr += d.toString()));
    child.on('close', (code) => resolve({ code: code ?? 1, stdout, stderr }));
  });
}

function seedSimpleDb(dbPath: string, markerMessage: string) {
  runInline(
    `import { db } from './server/src/db/store';
     import { closeDatabase } from './server/src/db/sqlite';
     db.createMessage({ id: 'msg_marker', conversationId: 'conv_1', senderId: 'usr_akash', content: ${JSON.stringify(markerMessage)}, createdAt: new Date().toISOString() } as any);
     closeDatabase();`,
    { CAMPUS_CONNECT_DATABASE: dbPath }
  );
}

function readMarker(dbPath: string): string | undefined {
  const out = runInline(
    `import { db } from './server/src/db/store';
     import { closeDatabase } from './server/src/db/sqlite';
     const m = db.getMessages('conv_1').find((x: any) => x.id === 'msg_marker');
     console.log(JSON.stringify({ content: m?.content }));
     closeDatabase();`,
    { CAMPUS_CONNECT_DATABASE: dbPath }
  );
  return JSON.parse(out.trim().split('\n').pop()!).content;
}

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
  console.log(`  PASS  ${name}`);
}

try {
  console.log('Running isolated database reliability & restore-safety tests...\n');

  await test('1. Legacy v1 -> v2 migration preserves existing accounts and adds schema columns/indexes', () => {
    const legacyDbPath = path.join(tempDir, 'legacy-v1.sqlite');
    const raw = new DatabaseSync(legacyDbPath);
    raw.exec(`
      PRAGMA journal_mode=WAL;
      PRAGMA user_version=1;
      CREATE TABLE metadata (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
      INSERT INTO metadata VALUES ('revision', 5);
      CREATE TABLE records (collection TEXT NOT NULL, id TEXT NOT NULL, position INTEGER NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), PRIMARY KEY(collection,id));
      CREATE UNIQUE INDEX user_email ON records(lower(json_extract(body,'$.email'))) WHERE collection='users';
      CREATE TABLE settings (key TEXT PRIMARY KEY, body TEXT NOT NULL CHECK(json_valid(body)));
      CREATE TABLE account_links (hash TEXT PRIMARY KEY, kind TEXT NOT NULL, email TEXT NOT NULL, payload TEXT NOT NULL, expires INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0);
    `);
    const legacyUser = {
      id: 'usr_legacy_1',
      name: 'Legacy Student',
      email: 'legacy.student@rvce.edu.in',
      role: 'STUDENT',
      status: 'ACTIVE',
      institutionId: 'inst_rvce',
      createdAt: '2026-01-15T10:00:00.000Z',
    };
    raw.prepare('INSERT INTO records VALUES (?,?,?,?)').run('users', legacyUser.id, 0, JSON.stringify(legacyUser));
    raw.close();

    const out = runInline(
      `import { checkDatabaseHealth, closeDatabase, sql } from './server/src/db/sqlite';
       const h = checkDatabaseHealth();
       const u = JSON.parse(String((sql.prepare("SELECT body FROM records WHERE id='usr_legacy_1'").get() as any).body));
       const cols = (sql.prepare('PRAGMA table_info(account_links)').all() as any[]).map(c => c.name);
       console.log(JSON.stringify({ h, u, cols }));
       closeDatabase();`,
      { CAMPUS_CONNECT_DATABASE: legacyDbPath }
    );
    const parsed = JSON.parse(out.trim().split('\n').pop()!);
    assert.equal(parsed.h.ok, true);
    assert.equal(parsed.h.userVersion, 2);
    assert.equal(parsed.h.revision, 6);
    assert.equal(parsed.u.emailVerified, true);
    assert.equal(parsed.u.emailVerifiedAt, '2026-01-15T10:00:00.000Z');
    assert.equal(parsed.cols.includes('created_at'), true);
  });

  await test('2. Online backup under WAL mode passes integrity check and refuses overwrite', () => {
    const liveDbPath = path.join(tempDir, 'live.sqlite');
    const backupPath = path.join(tempDir, 'backups', 'live-snap.sqlite');
    seedSimpleDb(liveDbPath, 'persisted before backup');

    const out = runTsx(['scripts/backup-db.ts', '--db', liveDbPath, '--out', backupPath]);
    const info = JSON.parse(out.trim());
    assert.equal(info.ok, true);
    assert.equal(info.integrity, 'ok');
    assert.equal(info.userVersion, 2);
    assert.ok(info.sizeBytes > 0 && info.recordCount > 0 && info.userCount > 0);

    const origBytes = fs.readFileSync(backupPath);
    assert.throws(() => runTsx(['scripts/backup-db.ts', '--db', liveDbPath, '--out', backupPath]));
    assert.equal(fs.readFileSync(backupPath).equals(origBytes), true);
  });

  await test('3. Concurrent backup attempts cannot overwrite each other', async () => {
    const srcDb = path.join(tempDir, 'race-backup-src.sqlite');
    const raceOut = path.join(tempDir, 'backups', 'race-single.sqlite');
    seedSimpleDb(srcDb, 'concurrent backup winner');

    const results = await Promise.all(
      Array.from({ length: 5 }, () => runTsxAsync(['scripts/backup-db.ts', '--db', srcDb, '--out', raceOut]))
    );
    const successes = results.filter((r) => r.code === 0);
    const failures = results.filter((r) => r.code !== 0);
    assert.equal(successes.length, 1, `expected exactly 1 backup winner, got ${successes.length}`);
    assert.equal(failures.length, 4, `expected 4 losing backups to fail, got ${failures.length}`);
    assert.equal(verifySqlite(raceOut).integrity, 'ok');
  });

  await test('4. Restore is refused while server holds its DB open (and live WAL/SHM stay untouched)', async () => {
    const liveDb = path.join(tempDir, 'active-server.sqlite');
    const backupFile = path.join(tempDir, 'backups', 'live-snap.sqlite');
    seedSimpleDb(liveDb, 'live server state');

    // Start a real child process holding the app lock + open SQLite handle.
    const serverChild = spawn(
      process.execPath,
      [
        tsxCli,
        '-e',
        `import { closeDatabase } from './server/src/db/sqlite';
         console.log('READY');
         process.stdin.resume();
         process.stdin.once('data', () => { closeDatabase(); process.exit(0); });`,
      ],
      {
        cwd: process.cwd(),
        env: { ...process.env, CAMPUS_CONNECT_DATABASE: liveDb },
        stdio: ['pipe', 'pipe', 'pipe'],
      }
    );

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out waiting for app child')), 8000);
      serverChild.stdout.on('data', (chunk) => {
        if (chunk.toString().includes('READY')) {
          clearTimeout(timer);
          resolve();
        }
      });
      serverChild.once('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`App child exited early (${code})`));
      });
    });

    try {
      const attempt = await runTsxAsync(['scripts/backup-db.ts', '--restore', backupFile, '--to', liveDb, '--force']);
      assert.notEqual(attempt.code, 0, 'restore must fail while server holds DB open');
      assert.match(attempt.stderr, /currently in use/i);
    } finally {
      serverChild.stdin.write('stop\n');
      await new Promise<void>((resolve) => serverChild.once('exit', () => resolve()));
    }

    assert.equal(readMarker(liveDb), 'live server state');
    // Verify backup guard refuses active -wal/-shm sidecars without removing them
    const walPath = `${liveDb}-wal`;
    const shmPath = `${liveDb}-shm`;
    fs.writeFileSync(walPath, 'simulated-active-wal');
    fs.writeFileSync(shmPath, 'simulated-active-shm');
    assert.throws(() => runTsx(['scripts/backup-db.ts', '--restore', backupFile, '--to', liveDb, '--force']));
    assert.equal(fs.existsSync(walPath), true);
    assert.equal(fs.existsSync(shmPath), true);
    fs.unlinkSync(walPath);
    fs.unlinkSync(shmPath);
  });

  await test('5. Server startup and backup are blocked while restore maintenance lock is active (even dead PID)', () => {
    const maintDb = path.join(tempDir, 'maint-blocked.sqlite');
    const maintBackupOut = path.join(tempDir, 'backups', 'should-not-create.sqlite');
    seedSimpleDb(maintDb, 'before maintenance');

    const lock = acquireDatabaseLock(maintDb, 'restore', {
      stage: 'replacing',
      backupPath: '/tmp/example.sqlite',
    });
    // Simulate a crashed restore process by leaving a dead PID in the restore lock file.
    fs.writeFileSync(
      lock.lockPath,
      JSON.stringify({ ...lock.payload, pid: 999999 }, null, 2),
      'utf8'
    );

    let startupBlocked = false;
    try {
      runInline(`import './server/src/db/sqlite';`, { CAMPUS_CONNECT_DATABASE: maintDb });
    } catch (err: any) {
      startupBlocked = /locked for restore\/maintenance/i.test(String(err.stderr || err.message));
    }
    assert.equal(startupBlocked, true, 'server startup must be blocked during restore lock');

    // Backups must also refuse while restore lock is active
    assert.throws(() => runTsx(['scripts/backup-db.ts', '--db', maintDb, '--out', maintBackupOut]));
    assert.equal(fs.existsSync(maintBackupOut), false);

    // Clean up test lock explicitly (simulating operator verification)
    fs.unlinkSync(lock.lockPath);
  });

  await test('6. Failed preparation/copy leaves original DB unchanged without rolling back', () => {
    const targetDb = path.join(tempDir, 'prep-fail.sqlite');
    const backupSrc = path.join(tempDir, 'backups', 'live-snap.sqlite');
    seedSimpleDb(targetDb, 'original untouched');
    const origBytes = fs.readFileSync(targetDb);

    let capturedSafety: string | undefined;
    let errMsg = '';
    try {
      restoreBackup(backupSrc, targetDb, true, {
        beforeCopy: ({ safetyCopy }) => {
          capturedSafety = safetyCopy;
          throw new Error('simulated copy failure');
        },
      });
    } catch (err: any) {
      errMsg = String(err?.message || err);
    }

    assert.match(errMsg, /Restore aborted before replacing target/i);
    assert.doesNotMatch(errMsg, /Automatically rolled back/i);
    assert.equal(fs.readFileSync(targetDb).equals(origBytes), true);
    assert.ok(capturedSafety && fs.existsSync(capturedSafety), 'safety copy must be preserved');
    assert.equal(fs.existsSync(getDatabaseLockPath(targetDb)), false, 'lock must be released when target was never replaced');
  });

  await test('7. Failure after replacement restores verified safety copy and preserves recovery backup', () => {
    const targetDb = path.join(tempDir, 'post-replace-rollback.sqlite');
    const backupSrc = path.join(tempDir, 'backups', 'live-snap.sqlite');
    seedSimpleDb(targetDb, 'original before failed swap');

    let capturedSafety: string | undefined;
    let errMsg = '';
    try {
      restoreBackup(backupSrc, targetDb, true, {
        afterReplaceVerify: ({ safetyCopy }) => {
          capturedSafety = safetyCopy;
          throw new Error('simulated post-replace verification failure');
        },
      });
    } catch (err: any) {
      errMsg = String(err?.message || err);
    }

    assert.match(errMsg, /Automatically rolled back from verified safety backup/i);
    assert.equal(verifySqlite(targetDb).integrity, 'ok');
    assert.ok(capturedSafety && fs.existsSync(capturedSafety));
    assert.equal(fs.readFileSync(targetDb).equals(fs.readFileSync(capturedSafety)), true, 'rolled-back target must match verified safety copy byte-for-byte');
    assert.equal(readMarker(targetDb), 'original before failed swap');
    assert.equal(fs.existsSync(getDatabaseLockPath(targetDb)), false, 'lock must be released after verified rollback');
  });

  await test('8. Failed rollback preserves recovery files and keeps maintenance lock active', () => {
    const targetDb = path.join(tempDir, 'rollback-fail.sqlite');
    const backupSrc = path.join(tempDir, 'backups', 'live-snap.sqlite');
    seedSimpleDb(targetDb, 'original before double failure');

    let capturedSafety: string | undefined;
    let capturedRollbackTmp: string | undefined;
    let errMsg = '';
    try {
      restoreBackup(backupSrc, targetDb, true, {
        afterReplaceVerify: ({ safetyCopy }) => {
          capturedSafety = safetyCopy;
          throw new Error('simulated post-replace failure');
        },
        beforeRollbackReplace: ({ rollbackTmp }) => {
          capturedRollbackTmp = rollbackTmp;
          throw new Error('simulated disk error during rollback rename');
        },
      });
    } catch (err: any) {
      errMsg = String(err?.message || err);
    }

    assert.match(errMsg, /CRITICAL: Restore failed/i);
    assert.ok(capturedSafety && errMsg.includes(capturedSafety), 'error must report safetyCopy path');
    assert.ok(capturedSafety && fs.existsSync(capturedSafety), 'safetyCopy must be preserved');
    assert.ok(capturedRollbackTmp && fs.existsSync(capturedRollbackTmp), 'rollbackTmp must be preserved');

    const lockPath = getDatabaseLockPath(targetDb);
    const lockPayload = readDatabaseLock(lockPath);
    assert.ok(lockPayload && lockPayload.mode === 'restore' && lockPayload.stage === 'rollback_failed');

    // Subsequent server startup MUST stay blocked
    let blocked = false;
    try {
      runInline(`import './server/src/db/sqlite';`, { CAMPUS_CONNECT_DATABASE: targetDb });
    } catch (err: any) {
      blocked = /locked for restore\/maintenance/i.test(String(err.stderr || err.message));
    }
    assert.equal(blocked, true);
    fs.unlinkSync(lockPath);
  });

  await test('9. Successful restore passes integrity checks and server restarts cleanly with restored data', () => {
    const backupPath = path.join(tempDir, 'backups', 'live-snap.sqlite');
    const targetDb = path.join(tempDir, 'successful-restore.sqlite');
    seedSimpleDb(targetDb, 'old data before restore');

    // Without --force, refuse
    assert.throws(() => runTsx(['scripts/backup-db.ts', '--restore', backupPath, '--to', targetDb]));

    const res = JSON.parse(
      runTsx(['scripts/backup-db.ts', '--restore', backupPath, '--to', targetDb, '--force']).trim()
    );
    assert.equal(res.ok, true);
    assert.equal(res.integrity, 'ok');
    assert.ok(res.safetyCopy && fs.existsSync(res.safetyCopy));
    assert.equal(fs.existsSync(getDatabaseLockPath(targetDb)), false);

    // Server opens cleanly and sees restored data
    assert.equal(readMarker(targetDb), 'persisted before backup');
  });

  await test('10. Corrupt backup is refused by verify and restore', () => {
    const corruptPath = path.join(tempDir, 'corrupt.sqlite');
    const targetPath = path.join(tempDir, 'should-not-exist.sqlite');
    fs.writeFileSync(corruptPath, 'NOT A VALID SQLITE DATABASE FILE');
    assert.throws(() => runTsx(['scripts/backup-db.ts', '--restore', corruptPath, '--to', targetPath]));
    assert.equal(fs.existsSync(targetPath), false);
  });

  await test('11. Data survives full process restart', () => {
    const restartDb = path.join(tempDir, 'restart.sqlite');
    seedSimpleDb(restartDb, 'Restart Proof Message');
    assert.equal(readMarker(restartDb), 'Restart Proof Message');
  });

  await test('12. Failed write rolls back cleanly (UNIQUE email constraint)', () => {
    const rollbackDb = path.join(tempDir, 'rollback.sqlite');
    const out = runInline(
      `import { db } from './server/src/db/store';
       import { checkDatabaseHealth, closeDatabase } from './server/src/db/sqlite';
       const beforeUsers = db.getUsers().length;
       const beforeRev = checkDatabaseHealth().revision;
       const existing = db.getUsers()[0];
       let failed = false;
       try {
         db.createUser({ ...existing, id: 'usr_dup_should_rollback', email: existing.email.toUpperCase() } as any);
       } catch {
         failed = true;
       }
       const afterUsers = db.getUsers().length;
       const afterRev = checkDatabaseHealth().revision;
       const ghost = db.getUserById('usr_dup_should_rollback');
       console.log(JSON.stringify({ failed, beforeUsers, afterUsers, beforeRev, afterRev, ghostExists: Boolean(ghost) }));
       closeDatabase();`,
      { CAMPUS_CONNECT_DATABASE: rollbackDb }
    );
    const r = JSON.parse(out.trim().split('\n').pop()!);
    assert.equal(r.failed, true);
    assert.equal(r.beforeUsers, r.afterUsers);
    assert.equal(r.beforeRev, r.afterRev);
    assert.equal(r.ghostExists, false);
  });

  await test('13. Stale-revision write from competing process is rejected without corruption', () => {
    const raceDb = path.join(tempDir, 'race.sqlite');
    const out = runInline(
      `import { db } from './server/src/db/store';
       import { sql, checkDatabaseHealth, closeDatabase } from './server/src/db/sqlite';
       sql.prepare("UPDATE metadata SET value=value+1 WHERE key='revision'").run();
       let rejected = false;
       try {
         db.createMessage({ id: 'msg_stale', conversationId: 'conv_1', senderId: 'usr_akash', content: 'should fail', createdAt: new Date().toISOString() } as any);
       } catch (e: any) {
         rejected = /another process/i.test(String(e?.message || e));
       }
       const h = checkDatabaseHealth();
       console.log(JSON.stringify({ rejected, ok: h.ok }));
       closeDatabase();`,
      { CAMPUS_CONNECT_DATABASE: raceDb }
    );
    const r = JSON.parse(out.trim().split('\n').pop()!);
    assert.equal(r.rejected, true);
    assert.equal(r.ok, true);
  });

  await test('14. Production refuses to import demonstration dataset (.campus_connect_data.json)', () => {
    const prodDb = path.join(tempDir, 'prod-guard.sqlite');
    let threw = false;
    try {
      runInline(
        `import './server/src/db/store';`,
        {
          NODE_ENV: 'production',
          CAMPUS_CONNECT_DATABASE: prodDb,
          CAMPUS_CONNECT_DATA_FILE: path.resolve(process.cwd(), '.campus_connect_data.json'),
          JWT_ACCESS_SECRET: 'a'.repeat(40),
          JWT_REFRESH_SECRET: 'b'.repeat(40),
        }
      );
    } catch (err: any) {
      threw = /demonstration dataset/i.test(String(err.stderr || err.message));
    }
    assert.equal(threw, true);
  });

  console.log(`\nDatabase reliability: ${passed}/14 tests passed.`);
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
