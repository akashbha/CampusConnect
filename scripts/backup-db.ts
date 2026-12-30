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
  if (fs.existsSync(dst)) {
    throw new Error(`Backup destination already exists: ${dst}. Refusing to overwrite an existing backup file.`);
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const tmpBackup = `${dst}.tmp-${process.pid}-${Date.now()}.sqlite`;
  const db = new DatabaseSync(src);
  try {
    db.exec('PRAGMA busy_timeout=5000');
    db.exec(`VACUUM INTO '${tmpBackup.replace(/'/g, "''")}'`);
  } catch (err) {
    if (fs.existsSync(tmpBackup)) fs.unlinkSync(tmpBackup);
    throw err;
  } finally {
    db.close();
  }
  try {
    const info = verifySqlite(tmpBackup);
    if (info.integrity !== 'ok') {
      throw new Error(`Backup integrity check failed: ${info.integrity}`);
    }
    fs.renameSync(tmpBackup, dst);
    return verifySqlite(dst);
  } catch (err) {
    if (fs.existsSync(tmpBackup)) fs.unlinkSync(tmpBackup);
    throw err;
  }
}

function assertTargetNotInUse(target: string) {
  // Never delete or overwrite live WAL/SHM/journal sidecar files.
  const activeSidecars = ['-wal', '-shm', '-journal'].filter((suffix) => fs.existsSync(target + suffix));
  if (activeSidecars.length > 0) {
    throw new Error(
      `Refusing to restore over ${target}: active SQLite sidecar file(s) detected (${activeSidecars.join(', ')}). ` +
        'Stop the application cleanly so SQLite checkpoints and closes before restoring.'
    );
  }

  // Probe exclusive access to ensure no running process holds the database open.
  const probe = new DatabaseSync(target);
  try {
    probe.exec('PRAGMA busy_timeout=0');
    probe.exec('BEGIN EXCLUSIVE');
    probe.exec('ROLLBACK');
  } catch {
    throw new Error(
      `Refusing to restore over ${target}: database appears to be in use by another process. Stop the application first.`
    );
  } finally {
    probe.close();
  }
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
    throw new Error(`Target already exists: ${target}. Pass --force to replace (stop the app first; a safety copy will be created).`);
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });

  const targetExisted = fs.existsSync(target);
  let safetyCopy: string | undefined;
  if (targetExisted) {
    assertTargetNotInUse(target);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    safetyCopy = `${target}.pre-restore-${stamp}.sqlite`;
    backupOnline(target, safetyCopy);
  }

  const tmpRestore = `${target}.restoring-${process.pid}-${Date.now()}.sqlite`;
  try {
    fs.copyFileSync(backupInfo.path, tmpRestore);
    const tmpCheck = verifySqlite(tmpRestore);
    if (tmpCheck.integrity !== 'ok') {
      throw new Error(`Restored copy failed integrity check: ${tmpCheck.integrity}`);
    }
    fs.renameSync(tmpRestore, target);
    const finalInfo = verifySqlite(target);
    if (finalInfo.integrity !== 'ok') {
      throw new Error(`Post-restore integrity check failed: ${finalInfo.integrity}`);
    }
    return { ...finalInfo, safetyCopy };
  } catch (err) {
    if (fs.existsSync(tmpRestore)) fs.unlinkSync(tmpRestore);
    // Attempt automatic rollback from the verified safety copy if target was replaced.
    if (safetyCopy && fs.existsSync(safetyCopy)) {
      try {
        const rollbackTmp = `${target}.rollback-${process.pid}.sqlite`;
        fs.copyFileSync(safetyCopy, rollbackTmp);
        fs.renameSync(rollbackTmp, target);
      } catch {
        // Preserve safetyCopy on disk for manual recovery
      }
    }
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
