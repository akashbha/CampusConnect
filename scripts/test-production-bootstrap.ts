import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-bootstrap-test-'));
const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: 'production', CAMPUS_CONNECT_DATABASE: path.join(dir, 'fresh.sqlite'),
  JWT_ACCESS_SECRET: 'a'.repeat(40), JWT_REFRESH_SECRET: 'b'.repeat(40), ADMIN_PASSWORD: 'LocalTestPassword!12345' };
delete env.CAMPUS_CONNECT_DATA_FILE;
const cli = path.resolve('node_modules/tsx/dist/cli.mjs');
try {
  const output = execFileSync(process.execPath, [cli, 'scripts/create-admin.ts', '--create', '--email', 'admin@rvce.edu.in', '--name', 'Test Administrator'], { env, encoding: 'utf8' });
  assert.match(output, /Provisioned COLLEGE_ADMIN/i);
  const result = execFileSync(process.execPath, [cli, '-e', `import { db } from './server/src/db/store'; import { closeDatabase } from './server/src/db/sqlite'; console.log(JSON.stringify({ users: db.getUsers().map(u => u.role) })); closeDatabase();`], { env, encoding: 'utf8' });
  const parsed = JSON.parse(result.trim().split('\n').pop()!);
  assert.deepEqual(parsed.users, ['COLLEGE_ADMIN']);
  console.log('Fresh production database and first administrator bootstrap passed.');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
