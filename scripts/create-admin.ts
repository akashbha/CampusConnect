import { db } from '../server/src/db/store';

const email = process.argv[2];

if (!email) {
  console.error('Usage: npm run create-admin <email>');
  process.exit(1);
}

const user = db.getUserByEmail(email);

if (!user) {
  console.error(`User with email ${email} not found.`);
  process.exit(1);
}

db.updateUser(user.id, { role: 'ADMIN' });
console.log(`Successfully promoted ${email} to ADMIN.`);
process.exit(0);