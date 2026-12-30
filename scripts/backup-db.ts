import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  acquireDatabaseLock,
  assertNoActiveRestoreLock,
  normalizeDbPath,
  publishFileExclusive,
} from '../server/src/db/lock';

export interface SqliteInfo {
  path: string;
  integrity: string;
  userVersion: number;
  revision: number;
  recordCount: number;
  userCount: number;
  sizeBytes: number;
}

export interface RestoreHooks {
  beforeSafetyBackup?: (ctx: { target: string; safetyCopy: string }) => void;
  beforeCopy?: (ctx: { target: string; tmpRestore: string; safetyCopy?: string }) => void;
  beforeReplace?: (ctx: { target: string; tmpRestore: string; safetyCopy?: string }) => void;
  afterReplaceVerify?: (ctx: { target: string; safetyCopy?: string }) => void;
  beforeRollbackReplace?: (ctx: { target: string; safetyCopy: string; rollbackTmp: string }) => void;
}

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

export function verifySqlite(filePath: string): SqliteInfo {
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

function createVerifiedSnapshot(sourcePath: string, destinationPath: string): SqliteInfo {
  const src = normalizeDbPath(sourcePath);
  const dst = normalizeDbPath(destinationPath);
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
  const tmpBackup = `${dst}.tmp-${process.pid}-${Date.now()}-${randomBytes(6).toString('hex')}.sqlite`;
  const db = new DatabaseSync(src);
  try {
    db.exec('PRAGMA busy_timeout=5000');
    db.exec(`VACUUM INTO '${tmpBackup.replace(/'/g, "''")}'`);
  } catch (err) {
    if (fs.existsSync(tmpBackup)) {
      try { fs.unlinkSync(tmpBackup); } catch {}
    }
    throw err;
  } finally {
    db.close();
  }
  try {
    const info = verifySqlite(tmpBackup);
    if (info.integrity !== 'ok') {
      throw new Error(`Backup integrity check failed: ${info.integrity}`);
    }
    // Exclusive atomic publish guarantees concurrent backups cannot overwrite each other.
    publishFileExclusive(tmpBackup, dst);
    const finalInfo = verifySqlite(dst);
    if (finalInfo.integrity !== 'ok') {
      throw new Error(`Published backup failed integrity check: ${finalInfo.integrity}`);
    }
    return finalInfo;
  } catch (err) {
    if (fs.existsSync(tmpBackup)) {
      try { fs.unlinkSync(tmpBackup); } catch {}
    }
    throw err;
  }
}

export function backupOnline(sourcePath: string, destinationPath: string): SqliteInfo {
  // Never take a backup while a restore/maintenance lock is active on the source database.
  assertNoActiveRestoreLock(sourcePath);
  return createVerifiedSnapshot(sourcePath, destinationPath);
}

function assertNoSidecars(target: string): void {
  // Never delete or overwrite live WAL/SHM/journal sidecar files.
  const activeSidecars = ['-wal', '-shm', '-journal'].filter((suffix) => fs.existsSync(target + suffix));
  if (activeSidecars.length > 0) {
    throw new Error(
      `Refusing to restore over ${target}: active SQLite sidecar file(s) detected (${activeSidecars.join(', ')}). ` +
        'Stop the application cleanly so SQLite checkpoints and closes before restoring.'
    );
  }
}

function assertExclusiveSqliteAccess(target: string): void {
  // Defense-in-depth against unmanaged external SQLite readers/writers while holding the maintenance lock.
  const probe = new DatabaseSync(target);
  try {
    probe.exec('PRAGMA busy_timeout=0');
    probe.exec('BEGIN EXCLUSIVE');
    probe.exec('ROLLBACK');
  } catch {
    throw new Error(
      `Refusing to restore over ${target}: database appears to be in use by another SQLite connection. Stop all clients first.`
    );
  } finally {
    probe.close();
  }
}

export function restoreBackup(
  backupPath: string,
  targetPath: string,
  force: boolean,
  hooks?: RestoreHooks
): SqliteInfo & { safetyCopy?: string } {
  const backupInfo = verifySqlite(backupPath);
  if (backupInfo.integrity !== 'ok') {
    throw new Error(`Refusing to restore corrupt backup (${backupInfo.integrity}).`);
  }

  const target = normalizeDbPath(targetPath);
  if (normalizeDbPath(backupInfo.path) === target) {
    throw new Error('Restore target must differ from backup file.');
  }

  // Acquire exclusive maintenance lock for the ENTIRE restore lifecycle.
  // Any concurrent server startup or restore attempt is blocked until release.
  const lock = acquireDatabaseLock(target, 'restore', {
    stage: 'checking_target',
    backupPath: backupInfo.path,
  });

  let keepLock = false;
  let targetReplaced = false;
  let safetyCopy: string | undefined;
  let rollbackTmp: string | undefined;
  const tmpRestore = `${target}.restoring-${process.pid}-${Date.now()}-${randomBytes(6).toString('hex')}.sqlite`;

  const onExit = () => {
    if (!keepLock) lock.release();
  };
  process.once('exit', onExit);

  try {
    const targetExisted = fs.existsSync(target);
    if (targetExisted && !force) {
      throw new Error(
        `Target already exists: ${target}. Pass --force to replace (stop the app first; a verified safety copy will be created).`
      );
    }

    fs.mkdirSync(path.dirname(target), { recursive: true });

    if (targetExisted) {
      assertNoSidecars(target);
      assertExclusiveSqliteAccess(target);

      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      safetyCopy = `${target}.pre-restore-${stamp}-${randomBytes(3).toString('hex')}.sqlite`;
      lock.update({ stage: 'creating_safety_backup', safetyCopy });
      hooks?.beforeSafetyBackup?.({ target, safetyCopy });
      createVerifiedSnapshot(target, safetyCopy);
      lock.update({ stage: 'safety_backup_verified', safetyCopy });
    } else {
      assertNoSidecars(target);
    }

    lock.update({ stage: 'copying_temp', safetyCopy });
    hooks?.beforeCopy?.({ target, tmpRestore, safetyCopy });
    fs.copyFileSync(backupInfo.path, tmpRestore);
    const tmpCheck = verifySqlite(tmpRestore);
    if (tmpCheck.integrity !== 'ok') {
      throw new Error(`Staged restore copy failed integrity check: ${tmpCheck.integrity}`);
    }

    // Re-check sidecars right before swapping in the verified file.
    assertNoSidecars(target);
    lock.update({ stage: 'replacing', safetyCopy });
    hooks?.beforeReplace?.({ target, tmpRestore, safetyCopy });
    fs.renameSync(tmpRestore, target);
    targetReplaced = true;

    lock.update({ stage: 'verifying_restored', safetyCopy });
    hooks?.afterReplaceVerify?.({ target, safetyCopy });
    const finalInfo = verifySqlite(target);
    if (finalInfo.integrity !== 'ok') {
      throw new Error(`Post-restore integrity check failed: ${finalInfo.integrity}`);
    }

    lock.update({ stage: 'complete', safetyCopy });
    return { ...finalInfo, safetyCopy };
  } catch (err: any) {
    const primaryMessage = err?.message || String(err);

    // Clean up only the unstaged temp restore file (never touch live WAL/SHM or safetyCopy).
    if (!targetReplaced && fs.existsSync(tmpRestore)) {
      try { fs.unlinkSync(tmpRestore); } catch {}
    }

    // Only attempt rollback when target was ACTUALLY replaced.
    if (!targetReplaced) {
      const safetyNote = safetyCopy && fs.existsSync(safetyCopy)
        ? ` Preserved safety backup: ${safetyCopy}.`
        : '';
      throw new Error(`Restore aborted before replacing target (${target}): ${primaryMessage}.${safetyNote}`);
    }

    // Target WAS replaced; roll back safely using verified safetyCopy if available.
    if (!safetyCopy || !fs.existsSync(safetyCopy)) {
      keepLock = true;
      lock.update({
        stage: 'rollback_failed',
        error: `No safety backup available after failed post-restore check: ${primaryMessage}`,
      });
      throw new Error(
        `Restore failed after replacing target (${target}): ${primaryMessage}. ` +
          `No safety backup was available (backup=${backupInfo.path}). Maintenance lock kept at ${lock.lockPath}.`
      );
    }

    try {
      lock.update({ stage: 'rolling_back', safetyCopy, error: primaryMessage });
      const safetyCheck = verifySqlite(safetyCopy);
      if (safetyCheck.integrity !== 'ok') {
        throw new Error(`Safety backup failed integrity verification (${safetyCheck.integrity}).`);
      }

      rollbackTmp = `${target}.rollback-${process.pid}-${Date.now()}-${randomBytes(6).toString('hex')}.sqlite`;
      fs.copyFileSync(safetyCopy, rollbackTmp);
      const rbCheck = verifySqlite(rollbackTmp);
      if (rbCheck.integrity !== 'ok') {
        throw new Error(`Staged rollback copy failed integrity verification (${rbCheck.integrity}).`);
      }

      hooks?.beforeRollbackReplace?.({ target, safetyCopy, rollbackTmp });
      fs.renameSync(rollbackTmp, target);
      rollbackTmp = undefined;

      const restoredOrigCheck = verifySqlite(target);
      if (restoredOrigCheck.integrity !== 'ok') {
        throw new Error(`Rolled-back target failed integrity verification (${restoredOrigCheck.integrity}).`);
      }
    } catch (rollbackErr: any) {
      // Rollback itself failed — preserve ALL recovery files AND keep maintenance lock active!
      keepLock = true;
      const rbMessage = rollbackErr?.message || String(rollbackErr);
      try {
        lock.update({
          stage: 'rollback_failed',
          safetyCopy,
          rollbackTmp: rollbackTmp && fs.existsSync(rollbackTmp) ? rollbackTmp : undefined,
          error: `${primaryMessage} | rollback error: ${rbMessage}`,
        });
      } catch {}
      const preserved = [
        `target=${target}`,
        `safetyCopy=${safetyCopy}`,
        `backupPath=${backupInfo.path}`,
        rollbackTmp && fs.existsSync(rollbackTmp) ? `rollbackTmp=${rollbackTmp}` : null,
        `lockPath=${lock.lockPath}`,
      ]
        .filter(Boolean)
        .join(', ');
      throw new Error(
        `CRITICAL: Restore failed (${primaryMessage}) AND rollback failed (${rbMessage}). ` +
          `Maintenance lock intentionally kept active to block server startup. Preserved recovery files: ${preserved}`
      );
    }

    throw new Error(
      `Restore failed after replacing target (${target}): ${primaryMessage}. ` +
        `Automatically rolled back from verified safety backup (${safetyCopy}) and confirmed integrity=ok.`
    );
  } finally {
    process.removeListener('exit', onExit);
    if (!keepLock) {
      lock.release();
    }
  }
}

function isMainModule(): boolean {
  if (!process.argv[1]) return false;
  return import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
}

if (isMainModule()) {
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
}
