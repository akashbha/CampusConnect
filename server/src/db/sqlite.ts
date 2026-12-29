import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const filename = path.resolve(process.env.CAMPUS_CONNECT_DATABASE || (process.env.CAMPUS_CONNECT_DATA_FILE ? process.env.CAMPUS_CONNECT_DATA_FILE + '.sqlite' : 'campus-connect.sqlite'));
fs.mkdirSync(path.dirname(filename), { recursive: true });
export const sql = new DatabaseSync(filename);
sql.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
 INSERT OR IGNORE INTO metadata VALUES ('revision',0);
 CREATE TABLE IF NOT EXISTS records (collection TEXT NOT NULL, id TEXT NOT NULL, position INTEGER NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), PRIMARY KEY(collection,id));
 CREATE UNIQUE INDEX IF NOT EXISTS user_email ON records(lower(json_extract(body,'$.email'))) WHERE collection='users';
 CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, body TEXT NOT NULL CHECK(json_valid(body)));
 CREATE TABLE IF NOT EXISTS account_links (hash TEXT PRIMARY KEY, kind TEXT NOT NULL, email TEXT NOT NULL, payload TEXT NOT NULL, expires INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0);
 PRAGMA user_version=1;`);
let revision = Number((sql.prepare("SELECT value FROM metadata WHERE key='revision'").get() as any).value);
export function readDatabase(): any | undefined {
  const rows = sql.prepare('SELECT * FROM records ORDER BY collection,position').all() as any[];
  const settings = sql.prepare('SELECT * FROM settings').all() as any[];
  revision = Number((sql.prepare("SELECT value FROM metadata WHERE key='revision'").get() as any).value);
  if (!rows.length && !settings.length) return undefined;
  const result: any = {};
  for (const row of settings) result[row.key] = JSON.parse(row.body);
  for (const row of rows) (result[row.collection] ||= []).push(JSON.parse(row.body));
  return result;
}
export function writeDatabase(data: any) {
  sql.exec('SAVEPOINT store_write');
  try {
    const current = Number((sql.prepare("SELECT value FROM metadata WHERE key='revision'").get() as any).value);
    if (current !== revision) throw new Error('Database changed in another process. Restart this server before writing.');
    sql.exec('DELETE FROM records; DELETE FROM settings;');
    const record = sql.prepare('INSERT INTO records VALUES (?,?,?,?)');
    const setting = sql.prepare('INSERT INTO settings VALUES (?,?)');
    for (const [key, value] of Object.entries(data)) {
      if (Array.isArray(value) && value.length) value.forEach((item, index) => record.run(key, String(item.id ?? index), index, JSON.stringify(item)));
      else setting.run(key, JSON.stringify(value));
    }
    sql.prepare("UPDATE metadata SET value=value+1 WHERE key='revision'").run();
    sql.exec('RELEASE store_write');
    revision++;
  } catch (error) { sql.exec('ROLLBACK TO store_write; RELEASE store_write'); throw error; }
}
