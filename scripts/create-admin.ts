import { randomUUID } from 'node:crypto';
import { db } from '../server/src/db/store';
import { hashPassword } from '../server/src/utils/auth';

const DEMO_PASSWORDS = new Set(['Student@123', 'Faculty@123', 'Principal@123', 'Admin@123']);

function readArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return undefined;
  return process.argv[idx + 1];
}

const isCreateMode = process.argv.includes('--create');
const allowAdditional = process.argv.includes('--allow-additional');
const requestedRole = (readArg('--role') || (isCreateMode ? 'COLLEGE_ADMIN' : 'ADMIN')).toUpperCase();

if (!['ADMIN', 'COLLEGE_ADMIN'].includes(requestedRole)) {
  console.error('Error: --role must be ADMIN or COLLEGE_ADMIN.');
  process.exit(1);
}

const role = requestedRole as 'ADMIN' | 'COLLEGE_ADMIN';

if (isCreateMode) {
  const email = (readArg('--email') || '').trim().toLowerCase();
  const name = (readArg('--name') || '').trim();
  const department = (readArg('--department') || 'Administration').trim();
  const institutionId = (readArg('--institution-id') || 'inst_rvce').trim();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!email || !email.includes('@') || !name) {
    console.error(
      'Usage: ADMIN_PASSWORD="<12+ chars>" npm run create-admin -- --create --email <email> --name "<full name>" [--department <dept>] [--role COLLEGE_ADMIN|ADMIN] [--institution-id <id>] [--allow-additional]'
    );
    process.exit(1);
  }

  if (password.length < 12 || password.length > 72 || DEMO_PASSWORDS.has(password)) {
    console.error('Error: Set ADMIN_PASSWORD env var to a unique password between 12 and 72 characters.');
    process.exit(1);
  }

  if (db.getUserByEmail(email)) {
    console.error(`Error: An account already exists for ${email}.`);
    process.exit(1);
  }

  const existingAdmins = db
    .getUsers()
    .filter((u) => u.role === 'ADMIN' || (role === 'COLLEGE_ADMIN' && u.role === 'COLLEGE_ADMIN' && u.institutionId === institutionId));

  if (existingAdmins.length > 0 && !allowAdditional) {
    console.error(
      `Error: An administrator already exists (${existingAdmins[0].email}). Pass --allow-additional to intentionally provision another ${role}.`
    );
    process.exit(1);
  }

  const now = new Date().toISOString();
  db.createUser({
    id: `usr_admin_${randomUUID().slice(0, 8)}`,
    name,
    email,
    institutionId,
    department,
    year: 0,
    designation: role === 'ADMIN' ? 'Platform Administrator' : 'Institution Administrator',
    avatar: '',
    bio: 'Provisioned administrator account.',
    skills: [],
    interests: [],
    languages: ['English'],
    availability: 'AVAILABLE',
    verified: true,
    verificationStatus: 'VERIFIED',
    emailVerified: true,
    emailVerifiedAt: now,
    role,
    status: 'ACTIVE',
    lastSeen: now,
    createdAt: now,
    updatedAt: now,
    stats: { completedProjects: 0, collaborationCount: 0, rating: 0, reviewCount: 0 },
    passwordHash: hashPassword(password),
    sessionVersion: 0,
  } as any);

  console.log(`Provisioned ${role} account for ${email} (institution: ${institutionId}).`);
  process.exit(0);
}

// Legacy promotion mode: npm run create-admin -- <email> [--role ADMIN|COLLEGE_ADMIN]
const email = process.argv[2];
if (!email || email.startsWith('--')) {
  console.error(
    'Usage:\n' +
      '  Bootstrap first admin: ADMIN_PASSWORD="<12+ chars>" npm run create-admin -- --create --email <email> --name "<full name>" [--role COLLEGE_ADMIN|ADMIN]\n' +
      '  Promote existing user: npm run create-admin -- <email> [--role ADMIN|COLLEGE_ADMIN]'
  );
  process.exit(1);
}

const user = db.getUserByEmail(email) as any;
if (!user) {
  console.error(`User with email ${email} not found.`);
  process.exit(1);
}
if (user.status === 'SUSPENDED') {
  console.error(`Cannot promote suspended account ${email}.`);
  process.exit(1);
}

const now = new Date().toISOString();
db.updateUser(user.id, {
  role,
  verified: true,
  verificationStatus: 'VERIFIED',
  emailVerified: true,
  emailVerifiedAt: user.emailVerifiedAt || now,
  status: 'ACTIVE',
  sessionVersion: (user.sessionVersion || 0) + 1,
} as any);
console.log(`Successfully promoted ${email} to ${role} and invalidated existing sessions.`);
process.exit(0);
