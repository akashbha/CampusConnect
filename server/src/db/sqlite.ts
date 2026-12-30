import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { acquireDatabaseLock, publishFileExclusive } from './lock';

const filename = path.resolve(process.env.CAMPUS_CONNECT_DATABASE || (process.env.CAMPUS_CONNECT_DATA_FILE ? process.env.CAMPUS_CONNECT_DATA_FILE + '.sqlite' : 'campus-connect.sqlite'));
fs.mkdirSync(path.dirname(filename), { recursive: true });
// Acquire exclusive app lock BEFORE opening SQLite so startup is blocked during restore/maintenance.
const dbLock = acquireDatabaseLock(filename, 'app', { stage: 'running' });
process.once('exit', () => {
  dbLock.release();
});
export const sql = new DatabaseSync(filename);
sql.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
 INSERT OR IGNORE INTO metadata VALUES ('revision',0);
 CREATE TABLE IF NOT EXISTS records (collection TEXT NOT NULL, id TEXT NOT NULL, position INTEGER NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), PRIMARY KEY(collection,id));
 CREATE UNIQUE INDEX IF NOT EXISTS user_email ON records(lower(json_extract(body,'$.email'))) WHERE collection='users';
 CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, body TEXT NOT NULL CHECK(json_valid(body)));
 CREATE TABLE IF NOT EXISTS account_links (hash TEXT PRIMARY KEY, kind TEXT NOT NULL, email TEXT NOT NULL, payload TEXT NOT NULL, expires INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0);
 CREATE INDEX IF NOT EXISTS account_links_email_kind ON account_links(lower(email), kind, used);`);

// Idempotent schema & legacy account migrations
function runMigrations() {
  const linkCols = sql.prepare('PRAGMA table_info(account_links)').all() as any[];
  if (!linkCols.some((col) => String(col.name) === 'created_at')) {
    sql.exec('ALTER TABLE account_links ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0;');
  }
  sql.exec('CREATE INDEX IF NOT EXISTS account_links_email_kind ON account_links(lower(email), kind, used);');

  const userVersion = Number((sql.prepare('PRAGMA user_version').get() as any).user_version || 0);
  if (userVersion < 2) {
    sql.exec('BEGIN IMMEDIATE');
    try {
      const userRows = sql
        .prepare("SELECT id, body FROM records WHERE collection='users'")
        .all() as { id: string; body: string }[];
      const updateStmt = sql.prepare("UPDATE records SET body=? WHERE collection='users' AND id=?");
      const nowIso = new Date().toISOString();
      let migrated = 0;

      for (const row of userRows) {
        const parsed = JSON.parse(String(row.body));
        if (parsed.emailVerified === undefined) {
          parsed.emailVerified = true;
          parsed.emailVerifiedAt = parsed.emailVerifiedAt || parsed.createdAt || nowIso;
          updateStmt.run(JSON.stringify(parsed), row.id);
          migrated++;
        }
      }

      if (migrated > 0) {
        sql.prepare("UPDATE metadata SET value=value+1 WHERE key='revision'").run();
      }
      sql.exec('PRAGMA user_version=2; COMMIT;');
    } catch (err) {
      sql.exec('ROLLBACK');
      throw err;
    }
  }
}
runMigrations();
let revision = Number((sql.prepare("SELECT value FROM metadata WHERE key='revision'").get() as any).value);
let recordSnapshot = new Map<string, { collection: string; id: string; position: number; body: string }>();
let settingSnapshot = new Map<string, string>();

function snapshotKey(collection: string, id: string): string {
  return `${collection}\0${id}`;
}

export function getDatabasePath(): string {
  return filename;
}

export function checkDatabaseHealth(): { ok: boolean; userVersion: number; revision: number; error?: string } {
  try {
    const ping = sql.prepare('SELECT 1 AS ok').get() as { ok?: number } | undefined;
    if (!ping || ping.ok !== 1) {
      return { ok: false, userVersion: 0, revision: 0, error: 'Database ping failed' };
    }
    const ver = Number((sql.prepare('PRAGMA user_version').get() as any)?.user_version || 0);
    const rev = Number((sql.prepare("SELECT value FROM metadata WHERE key='revision'").get() as any)?.value || 0);
    return { ok: true, userVersion: ver, revision: rev };
  } catch (err: any) {
    return { ok: false, userVersion: 0, revision: 0, error: err?.message || 'Database unavailable' };
  }
}

export function backupDatabase(destinationPath: string): { path: string; sizeBytes: number; revision: number; integrity: string } {
  const target = path.resolve(destinationPath);
  if (fs.existsSync(target)) {
    throw new Error(`Backup destination already exists: ${target}. Refusing to overwrite an existing backup.`);
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmpTarget = `${target}.tmp-${process.pid}-${Date.now()}-${randomBytes(6).toString('hex')}.sqlite`;
  try {
    sql.exec(`VACUUM INTO '${tmpTarget.replace(/'/g, "''")}'`);
    const verify = new DatabaseSync(tmpTarget, { readOnly: true });
    let integrity = 'unknown';
    let rev = 0;
    try {
      integrity = String((verify.prepare('PRAGMA integrity_check').get() as any)?.integrity_check || 'unknown');
      rev = Number((verify.prepare("SELECT value FROM metadata WHERE key='revision'").get() as any)?.value || 0);
    } finally {
      verify.close();
    }
    if (integrity !== 'ok') {
      throw new Error(`Backup integrity check failed: ${integrity}`);
    }
    publishFileExclusive(tmpTarget, target);
    const sizeBytes = fs.statSync(target).size;
    return { path: target, sizeBytes, revision: rev, integrity };
  } catch (err) {
    if (fs.existsSync(tmpTarget)) {
      try { fs.unlinkSync(tmpTarget); } catch {}
    }
    throw err;
  }
}

export function closeDatabase(): void {
  try {
    sql.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  } catch {
    // Ignore checkpoint errors if DB is read-only or already closed
  }
  try {
    sql.close();
  } catch {
    // Ignore double-close
  } finally {
    // Release lock only AFTER SQLite checkpoint and close complete.
    dbLock.release();
  }
}

export function readDatabase(): any | undefined {
  const rows = sql.prepare('SELECT * FROM records ORDER BY collection,position').all() as any[];
  const settings = sql.prepare('SELECT * FROM settings').all() as any[];
  revision = Number((sql.prepare("SELECT value FROM metadata WHERE key='revision'").get() as any).value);
  const nextRecords = new Map<string, { collection: string; id: string; position: number; body: string }>();
  const nextSettings = new Map<string, string>();
  if (!rows.length && !settings.length) {
    recordSnapshot = nextRecords;
    settingSnapshot = nextSettings;
    return undefined;
  }
  const result: any = {};
  for (const row of settings) {
    const key = String(row.key);
    const body = String(row.body);
    nextSettings.set(key, body);
    result[key] = JSON.parse(body);
  }
  for (const row of rows) {
    const collection = String(row.collection);
    const id = String(row.id);
    const position = Number(row.position);
    const body = String(row.body);
    nextRecords.set(snapshotKey(collection, id), { collection, id, position, body });
    (result[collection] ||= []).push(JSON.parse(body));
  }
  recordSnapshot = nextRecords;
  settingSnapshot = nextSettings;
  return result;
}

export function writeDatabase(data: any) {
  const nextRecords = new Map<string, { collection: string; id: string; position: number; body: string }>();
  const nextSettings = new Map<string, string>();

  for (const [key, value] of Object.entries(data)) {
    if (Array.isArray(value) && value.length) {
      value.forEach((item, index) => {
        const id = String(item?.id ?? index);
        nextRecords.set(snapshotKey(key, id), {
          collection: key,
          id,
          position: index,
          body: JSON.stringify(item),
        });
      });
    } else {
      nextSettings.set(key, JSON.stringify(value));
    }
  }

  sql.exec('SAVEPOINT store_write');
  try {
    const current = Number((sql.prepare("SELECT value FROM metadata WHERE key='revision'").get() as any).value);
    if (current !== revision) {
      throw new Error('Database changed in another process. Restart this server before writing.');
    }

    let changed = false;
    const deleteRecord = sql.prepare('DELETE FROM records WHERE collection=? AND id=?');
    const upsertRecord = sql.prepare(
      'INSERT INTO records (collection,id,position,body) VALUES (?,?,?,?) ON CONFLICT(collection,id) DO UPDATE SET position=excluded.position, body=excluded.body'
    );
    const deleteSetting = sql.prepare('DELETE FROM settings WHERE key=?');
    const upsertSetting = sql.prepare(
      'INSERT INTO settings (key,body) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET body=excluded.body'
    );

    for (const [key, prev] of recordSnapshot) {
      if (!nextRecords.has(key)) {
        deleteRecord.run(prev.collection, prev.id);
        changed = true;
      }
    }
    for (const [key, next] of nextRecords) {
      const prev = recordSnapshot.get(key);
      if (!prev || prev.body !== next.body || prev.position !== next.position) {
        upsertRecord.run(next.collection, next.id, next.position, next.body);
        changed = true;
      }
    }

    for (const key of settingSnapshot.keys()) {
      if (!nextSettings.has(key)) {
        deleteSetting.run(key);
        changed = true;
      }
    }
    for (const [key, body] of nextSettings) {
      if (settingSnapshot.get(key) !== body) {
        upsertSetting.run(key, body);
        changed = true;
      }
    }

    if (changed) {
      sql.prepare("UPDATE metadata SET value=value+1 WHERE key='revision'").run();
    }
    sql.exec('RELEASE store_write');
    recordSnapshot = nextRecords;
    settingSnapshot = nextSettings;
    if (changed) revision++;
  } catch (error) {
    sql.exec('ROLLBACK TO store_write; RELEASE store_write');
    throw error;
  }
}
