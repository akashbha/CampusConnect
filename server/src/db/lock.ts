import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export type DatabaseLockMode = 'app' | 'restore';

export interface DatabaseLockPayload {
  mode: DatabaseLockMode;
  pid: number;
  hostname: string;
  token: string;
  dbPath: string;
  startedAt: string;
  updatedAt: string;
  stage?: string;
  backupPath?: string;
  safetyCopy?: string;
  rollbackTmp?: string;
  error?: string;
}

export interface DatabaseLockHandle {
  lockPath: string;
  token: string;
  mode: DatabaseLockMode;
  payload: DatabaseLockPayload;
  update: (patch: Partial<Omit<DatabaseLockPayload, 'mode' | 'pid' | 'hostname' | 'token' | 'dbPath' | 'startedAt'>>) => void;
  release: () => void;
  released: () => boolean;
}

export class DatabaseLockError extends Error {
  constructor(
    message: string,
    public readonly lockPath: string,
    public readonly holder?: DatabaseLockPayload | null
  ) {
    super(message);
    this.name = 'DatabaseLockError';
  }
}

export function normalizeDbPath(dbPath: string): string {
  const abs = path.resolve(dbPath);
  const dir = path.dirname(abs);
  try {
    if (fs.existsSync(dir)) {
      return path.join(fs.realpathSync(dir), path.basename(abs));
    }
  } catch {
    // Fall back to path.resolve if realpath fails
  }
  return abs;
}

export function getDatabaseLockPath(dbPath: string): string {
  return `${normalizeDbPath(dbPath)}.lock`;
}

export function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err: any) {
    // EPERM means the process exists but belongs to another user.
    return err?.code === 'EPERM';
  }
}

function sleepSync(ms: number): void {
  const buffer = new SharedArrayBuffer(4);
  const arr = new Int32Array(buffer);
  Atomics.wait(arr, 0, 0, ms);
}

export function readDatabaseLock(lockPath: string): DatabaseLockPayload | null {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const raw = fs.readFileSync(lockPath, 'utf8').trim();
      if (!raw) {
        sleepSync(20);
        continue;
      }
      const parsed = JSON.parse(raw);
      if (parsed && (parsed.mode === 'app' || parsed.mode === 'restore') && typeof parsed.token === 'string') {
        return parsed as DatabaseLockPayload;
      }
      return null;
    } catch (err: any) {
      if (err?.code === 'ENOENT') return null;
      if (err?.code === 'EPERM' || err?.code === 'EBUSY' || err instanceof SyntaxError) {
        sleepSync(20);
        continue;
      }
      return null;
    }
  }
  return null;
}

function writeFileDurable(filePath: string, content: string): void {
  const fd = fs.openSync(filePath, 'w');
  try {
    fs.writeFileSync(fd, content, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

function formatHolderSummary(lockPath: string, holder: DatabaseLockPayload | null): string {
  if (!holder) {
    return `lock file ${lockPath} exists but could not be parsed (manual inspection required)`;
  }
  const parts = [
    `mode=${holder.mode}`,
    `pid=${holder.pid}`,
    `host=${holder.hostname}`,
    `startedAt=${holder.startedAt}`,
  ];
  if (holder.stage) parts.push(`stage=${holder.stage}`);
  if (holder.backupPath) parts.push(`backupPath=${holder.backupPath}`);
  if (holder.safetyCopy) parts.push(`safetyCopy=${holder.safetyCopy}`);
  if (holder.rollbackTmp) parts.push(`rollbackTmp=${holder.rollbackTmp}`);
  if (holder.error) parts.push(`error=${holder.error}`);
  return `${parts.join(', ')} (${lockPath})`;
}

/**
 * Serializes stale app-lock cleanup using a short-lived exclusive reclaim gate.
 * Never reclaims restore/maintenance locks or locks owned by another host.
 */
function tryReclaimStaleAppLock(lockPath: string): boolean {
  const reclaimPath = `${lockPath}.reclaim`;
  let reclaimFd: number | null = null;
  try {
    reclaimFd = fs.openSync(reclaimPath, 'wx');
    const meta = JSON.stringify({ pid: process.pid, hostname: os.hostname(), createdAt: Date.now() });
    fs.writeFileSync(reclaimFd, meta, 'utf8');
    fs.fsyncSync(reclaimFd);
    fs.closeSync(reclaimFd);
    reclaimFd = null;
  } catch (err: any) {
    if (err?.code === 'EEXIST') {
      // Clean up a dead same-host reclaim gate if a prior process died mid-reclaim.
      try {
        const raw = fs.readFileSync(reclaimPath, 'utf8').trim();
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && parsed.hostname === os.hostname() && !isPidAlive(Number(parsed.pid))) {
          fs.unlinkSync(reclaimPath);
        }
      } catch {
        // Another process is actively reclaiming
      }
      return false;
    }
    return false;
  } finally {
    if (reclaimFd !== null) {
      try { fs.closeSync(reclaimFd); } catch {}
    }
  }

  try {
    const holder = readDatabaseLock(lockPath);
    if (!holder) {
      // File disappeared or is completely unreadable; only remove if genuinely gone.
      return !fs.existsSync(lockPath);
    }
    if (holder.mode !== 'app') {
      return false;
    }
    if (holder.hostname !== os.hostname()) {
      return false;
    }
    if (isPidAlive(holder.pid)) {
      return false;
    }
    fs.unlinkSync(lockPath);
    return true;
  } catch (err: any) {
    return err?.code === 'ENOENT';
  } finally {
    try { fs.unlinkSync(reclaimPath); } catch {}
  }
}

export function assertNoActiveRestoreLock(dbPath: string): void {
  const lockPath = getDatabaseLockPath(dbPath);
  if (!fs.existsSync(lockPath)) return;
  const holder = readDatabaseLock(lockPath);
  if (!holder || holder.mode === 'restore') {
    throw new DatabaseLockError(
      `Database maintenance/restore lock is active: ${formatHolderSummary(lockPath, holder)}. ` +
        'Verify database integrity and recovery files before removing the lock.',
      lockPath,
      holder
    );
  }
}

export function acquireDatabaseLock(
  dbPath: string,
  mode: DatabaseLockMode,
  initialMeta: Partial<Pick<DatabaseLockPayload, 'stage' | 'backupPath' | 'safetyCopy'>> = {}
): DatabaseLockHandle {
  const normalized = normalizeDbPath(dbPath);
  const lockPath = getDatabaseLockPath(normalized);
  fs.mkdirSync(path.dirname(lockPath), { recursive: true });

  const token = randomUUID();
  const now = new Date().toISOString();
  let payload: DatabaseLockPayload = {
    mode,
    pid: process.pid,
    hostname: os.hostname(),
    token,
    dbPath: normalized,
    startedAt: now,
    updatedAt: now,
    ...initialMeta,
  };

  for (let attempt = 0; attempt < 5; attempt++) {
    let fd: number | null = null;
    try {
      fd = fs.openSync(lockPath, 'wx');
      fs.writeFileSync(fd, JSON.stringify(payload, null, 2), 'utf8');
      fs.fsyncSync(fd);
      fs.closeSync(fd);
      fd = null;

      let released = false;

      const update: DatabaseLockHandle['update'] = (patch) => {
        if (released) return;
        payload = {
          ...payload,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        const tmpMeta = `${lockPath}.meta-${process.pid}-${randomUUID().slice(0, 8)}`;
        writeFileDurable(tmpMeta, JSON.stringify(payload, null, 2));
        for (let r = 0; r < 5; r++) {
          try {
            fs.renameSync(tmpMeta, lockPath);
            return;
          } catch (err: any) {
            if ((err?.code === 'EPERM' || err?.code === 'EBUSY') && r < 4) {
              sleepSync(20);
              continue;
            }
            try { fs.unlinkSync(tmpMeta); } catch {}
            throw err;
          }
        }
      };

      const release = () => {
        if (released) return;
        released = true;
        try {
          const current = readDatabaseLock(lockPath);
          if (current && current.token === token) {
            fs.unlinkSync(lockPath);
          }
        } catch {
          // Ignore ENOENT or already cleaned up lock on shutdown
        }
      };

      return {
        lockPath,
        token,
        mode,
        get payload() {
          return payload;
        },
        update,
        release,
        released: () => released,
      };
    } catch (err: any) {
      if (fd !== null) {
        try { fs.closeSync(fd); } catch {}
        try { fs.unlinkSync(lockPath); } catch {}
      }
      if (err?.code !== 'EEXIST') throw err;

      const holder = readDatabaseLock(lockPath);
      if (holder && holder.mode === 'restore') {
        throw new DatabaseLockError(
          `Database is locked for restore/maintenance: ${formatHolderSummary(lockPath, holder)}. ` +
            'Do not start the application or run backups until maintenance finishes or recovery is verified.',
          lockPath,
          holder
        );
      }

      if (!holder) {
        if (attempt < 4) {
          sleepSync(30);
          continue;
        }
        throw new DatabaseLockError(
          `Database lock file is unreadable or being initialized: ${lockPath}. Inspect manually before continuing.`,
          lockPath,
          null
        );
      }

      // Existing holder is mode === 'app'
      if (holder.hostname === os.hostname() && !isPidAlive(holder.pid)) {
        if (tryReclaimStaleAppLock(lockPath)) {
          continue;
        }
      }

      throw new DatabaseLockError(
        `Database is currently in use by another process: ${formatHolderSummary(lockPath, holder)}. ` +
          (mode === 'restore'
            ? 'Stop the application cleanly before restoring.'
            : 'Run only one application process per SQLite database.'),
        lockPath,
        holder
      );
    }
  }

  throw new DatabaseLockError(`Could not acquire database lock: ${lockPath}`, lockPath, null);
}

/**
 * Atomically publishes a completed temp file to destinationPath without ever overwriting
 * an existing file (even under concurrent races on POSIX or Windows).
 */
export function publishFileExclusive(sourceTempPath: string, destinationPath: string): void {
  const src = path.resolve(sourceTempPath);
  const dst = path.resolve(destinationPath);
  try {
    fs.linkSync(src, dst);
    try { fs.unlinkSync(src); } catch {}
  } catch (err: any) {
    if (err?.code === 'EEXIST') {
      throw new Error(`Destination already exists: ${dst}. Refusing to overwrite an existing file.`);
    }
    if (['ENOTSUP', 'ENOSYS', 'EXDEV', 'EPERM'].includes(String(err?.code || ''))) {
      try {
        fs.copyFileSync(src, dst, fs.constants.COPYFILE_EXCL);
        try { fs.unlinkSync(src); } catch {}
        return;
      } catch (copyErr: any) {
        if (copyErr?.code === 'EEXIST') {
          throw new Error(`Destination already exists: ${dst}. Refusing to overwrite an existing file.`);
        }
        throw copyErr;
      }
    }
    throw err;
  }
}
