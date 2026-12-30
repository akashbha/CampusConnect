import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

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

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
  console.log(`  PASS  ${name}`);
}

try {
  console.log('Running isolated database reliability tests...\n');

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

    // Open through app sqlite module in isolated child process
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

    // Seed live DB with WAL active
    runInline(
      `import { db } from './server/src/db/store';
       import { closeDatabase } from './server/src/db/sqlite';
       db.createMessage({ id: 'msg_backup_test', conversationId: 'conv_1', senderId: 'usr_akash', content: 'persisted before backup', createdAt: new Date().toISOString() } as any);
       closeDatabase();`,
      { CAMPUS_CONNECT_DATABASE: liveDbPath }
    );

    const out = runTsx(['scripts/backup-db.ts', '--db', liveDbPath, '--out', backupPath]);
    const info = JSON.parse(out.trim());
    assert.equal(info.ok, true);
    assert.equal(info.integrity, 'ok');
    assert.equal(info.userVersion, 2);
    assert.ok(info.sizeBytes > 0);
    assert.ok(info.recordCount > 0);
    assert.ok(info.userCount > 0);

    // Must refuse to overwrite an existing backup file and preserve original bytes
    const origBytes = fs.readFileSync(backupPath);
    assert.throws(() => runTsx(['scripts/backup-db.ts', '--db', liveDbPath, '--out', backupPath]));
    assert.deepEqual(fs.readFileSync(backupPath), origBytes);
  });

  await test('3. Restore to fresh target DB preserves records and guards against live WAL/locked targets', () => {
    const backupPath = path.join(tempDir, 'backups', 'live-snap.sqlite');
    const restoredPath = path.join(tempDir, 'restored.sqlite');

    const first = JSON.parse(runTsx(['scripts/backup-db.ts', '--restore', backupPath, '--to', restoredPath]).trim());
    assert.equal(first.ok, true);
    assert.equal(first.integrity, 'ok');

    // Verify restored data opens cleanly via store
    const checkOut = runInline(
      `import { db } from './server/src/db/store';
       import { closeDatabase } from './server/src/db/sqlite';
       const msg = db.getMessages('conv_1').find(m => m.id === 'msg_backup_test');
       console.log(JSON.stringify({ found: Boolean(msg), content: msg?.content, users: db.getUsers().length }));
       closeDatabase();`,
      { CAMPUS_CONNECT_DATABASE: restoredPath }
    );
    const check = JSON.parse(checkOut.trim().split('\n').pop()!);
    assert.equal(check.found, true);
    assert.equal(check.content, 'persisted before backup');
    assert.ok(check.users > 0);

    // Without --force, must refuse to overwrite existing target
    assert.throws(() => runTsx(['scripts/backup-db.ts', '--restore', backupPath, '--to', restoredPath]));

    // With active -wal/-shm sidecars present, must refuse AND never delete them
    const walPath = `${restoredPath}-wal`;
    const shmPath = `${restoredPath}-shm`;
    fs.writeFileSync(walPath, 'simulated-active-wal');
    fs.writeFileSync(shmPath, 'simulated-active-shm');
    assert.throws(() => runTsx(['scripts/backup-db.ts', '--restore', backupPath, '--to', restoredPath, '--force']));
    assert.equal(fs.existsSync(walPath), true);
    assert.equal(fs.existsSync(shmPath), true);
    fs.unlinkSync(walPath);
    fs.unlinkSync(shmPath);

    // With an active SQLite exclusive lock held in-process, must refuse
    const lockHandle = new DatabaseSync(restoredPath);
    try {
      lockHandle.exec('BEGIN EXCLUSIVE');
      assert.throws(() => runTsx(['scripts/backup-db.ts', '--restore', backupPath, '--to', restoredPath, '--force']));
    } finally {
      lockHandle.exec('ROLLBACK');
      lockHandle.close();
    }

    // Overwrite restore with --force on cleanly closed target succeeds and creates a safety copy
    const second = JSON.parse(
      runTsx(['scripts/backup-db.ts', '--restore', backupPath, '--to', restoredPath, '--force']).trim()
    );
    assert.equal(second.ok, true);
    assert.ok(second.safetyCopy && fs.existsSync(second.safetyCopy));
  });

  await test('4. Corrupt backup is refused by verify and restore', () => {
    const corruptPath = path.join(tempDir, 'corrupt.sqlite');
    const targetPath = path.join(tempDir, 'should-not-exist.sqlite');
    fs.writeFileSync(corruptPath, 'NOT A VALID SQLITE DATABASE FILE');
    assert.throws(() => runTsx(['scripts/backup-db.ts', '--restore', corruptPath, '--to', targetPath]));
    assert.equal(fs.existsSync(targetPath), false);
  });

  await test('5. Data survives full process restart', () => {
    const restartDb = path.join(tempDir, 'restart.sqlite');
    runInline(
      `import { db } from './server/src/db/store';
       import { closeDatabase } from './server/src/db/sqlite';
       db.createMessage({ id: 'msg_restart_1', conversationId: 'conv_1', senderId: 'usr_akash', content: 'Restart Proof Message', createdAt: new Date().toISOString() } as any);
       closeDatabase();`,
      { CAMPUS_CONNECT_DATABASE: restartDb }
    );
    const out = runInline(
      `import { db } from './server/src/db/store';
       import { closeDatabase } from './server/src/db/sqlite';
       const m = db.getMessages('conv_1').find((x: any) => x.id === 'msg_restart_1');
       console.log(JSON.stringify({ found: Boolean(m), content: m?.content }));
       closeDatabase();`,
      { CAMPUS_CONNECT_DATABASE: restartDb }
    );
    const parsed = JSON.parse(out.trim().split('\n').pop()!);
    assert.equal(parsed.found, true);
    assert.equal(parsed.content, 'Restart Proof Message');
  });

  await test('6. Failed write rolls back cleanly (UNIQUE email constraint)', () => {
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

  await test('7. Stale-revision write from competing process is rejected without corruption', () => {
    const raceDb = path.join(tempDir, 'race.sqlite');
    const out = runInline(
      `import { db } from './server/src/db/store';
       import { sql, checkDatabaseHealth, closeDatabase } from './server/src/db/sqlite';
       // Simulate another process incrementing revision directly in SQLite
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

  await test('8. Production refuses to import demonstration dataset (.campus_connect_data.json)', () => {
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

  console.log(`\nDatabase reliability: ${passed}/8 tests passed.`);
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
