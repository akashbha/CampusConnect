import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

function readArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return undefined;
  return process.argv[idx + 1];
}

function usage(): never {
  console.error(
    'Usage:\n' +
      '  Backup:  npx tsx scripts/backup-db.ts [--db <source.sqlite>] [--out <backup.sqlite> | --dir <backupDir>]\n' +
      '  Restore: npx tsx scripts/backup-db.ts --restore <backup.sqlite> --to <target.sqlite> [--force]\n' +
      '  Verify:  npx tsx scripts/backup-db.ts --verify <backup.sqlite>'
  );
  process.exit(1);
}

function verifySqlite(filePath: string) {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    throw new Error(`SQLite file not found: ${abs}`);
  }
  const db = new DatabaseSync(abs, { readOnly: true });
  try {
    const integrity = String((db.prepare('PRAGMA integrity_check').get() as any)?.integrity_check || 'unknown');
    const userVersion = Number((db.prepare('PRAGMA user_version').get() as any)?.user_version || 0);
    const hasMeta = Boolean(
      db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='metadata'").get()
    );
    const revision = hasMeta
      ? Number((db.prepare("SELECT value FROM metadata WHERE key='revision'").get() as any)?.value || 0)
      : 0;
    const hasRecords = Boolean(
      db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='records'").get()
    );
    const recordCount = hasRecords
      ? Number((db.prepare('SELECT COUNT(*) AS c FROM records').get() as any)?.c || 0)
      : 0;
    const userCount = hasRecords
      ? Number((db.prepare("SELECT COUNT(*) AS c FROM records WHERE collection='users'").get() as any)?.c || 0)
      : 0;
    const sizeBytes = fs.statSync(abs).size;
    return { path: abs, integrity, userVersion, revision, recordCount, userCount, sizeBytes };
  } finally {
    db.close();
  }
}

function backupOnline(sourcePath: string, destinationPath: string) {
  const src = path.resolve(sourcePath);
  const dst = path.resolve(destinationPath);
  if (!fs.existsSync(src)) {
    throw new Error(`Source database not found: ${src}`);
  }
  if (src === dst) {
    throw new Error('Backup destination must differ from source database.');
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  if (fs.existsSync(dst)) {
    fs.unlinkSync(dst);
  }
  const db = new DatabaseSync(src);
  try {
    db.exec('PRAGMA busy_timeout=5000');
    db.exec(`VACUUM INTO '${dst.replace(/'/g, "''")}'`);
  } finally {
    db.close();
  }
  const info = verifySqlite(dst);
  if (info.integrity !== 'ok') {
    fs.unlinkSync(dst);
    throw new Error(`Backup integrity check failed: ${info.integrity}`);
  }
  return info;
}

function restoreBackup(backupPath: string, targetPath: string, force: boolean) {
  const backupInfo = verifySqlite(backupPath);
  if (backupInfo.integrity !== 'ok') {
    throw new Error(`Refusing to restore corrupt backup (${backupInfo.integrity}).`);
  }
  const target = path.resolve(targetPath);
  if (backupInfo.path === target) {
    throw new Error('Restore target must differ from backup file.');
  }
  if (fs.existsSync(target) && !force) {
    throw new Error(`Target already exists: ${target}. Pass --force to replace (a safety copy will be created first).`);
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });

  let safetyCopy: string | undefined;
  if (fs.existsSync(target)) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    safetyCopy = `${target}.pre-restore-${stamp}.sqlite`;
    backupOnline(target, safetyCopy);
  }

  const tmpRestore = `${target}.restoring-${process.pid}.sqlite`;
  try {
    fs.copyFileSync(backupInfo.path, tmpRestore);
    const tmpCheck = verifySqlite(tmpRestore);
    if (tmpCheck.integrity !== 'ok') {
      throw new Error(`Restored copy failed integrity check: ${tmpCheck.integrity}`);
    }
    // Remove stale WAL/SHM sidecars for target before swapping in clean snapshot
    for (const suffix of ['-wal', '-shm']) {
      if (fs.existsSync(target + suffix)) fs.unlinkSync(target + suffix);
    }
    fs.renameSync(tmpRestore, target);
    const finalInfo = verifySqlite(target);
    return { ...finalInfo, safetyCopy };
  } catch (err) {
    if (fs.existsSync(tmpRestore)) fs.unlinkSync(tmpRestore);
    throw err;
  }
}

try {
  const verifyArg = readArg('--verify');
  if (verifyArg) {
    const info = verifySqlite(verifyArg);
    console.log(JSON.stringify({ ok: info.integrity === 'ok', action: 'verify', ...info }, null, 2));
    process.exit(info.integrity === 'ok' ? 0 : 1);
  }

  const restoreArg = readArg('--restore');
  if (restoreArg) {
    const toArg = readArg('--to');
    if (!toArg) usage();
    const result = restoreBackup(restoreArg, toArg, process.argv.includes('--force'));
    console.log(JSON.stringify({ ok: true, action: 'restore', ...result }, null, 2));
    process.exit(0);
  }

  const sourceDb =
    readArg('--db') ||
    process.env.CAMPUS_CONNECT_DATABASE ||
    'campus-connect.sqlite';
  const outArg = readArg('--out');
  const dirArg = readArg('--dir') || process.env.CAMPUS_CONNECT_BACKUP_DIR || './backups';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = outArg || path.join(dirArg, `campus-connect-${stamp}.sqlite`);
  const info = backupOnline(sourceDb, dest);
  console.log(JSON.stringify({ ok: true, action: 'backup', ...info }, null, 2));
  process.exit(0);
} catch (err: any) {
  console.error(JSON.stringify({ ok: false, error: err?.message || String(err) }));
  process.exit(1);
}
