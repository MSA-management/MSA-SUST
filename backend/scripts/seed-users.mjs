// Seeds three starter accounts: one member, one moderator, one admin.   npm run db:seed-users
// The moderator and admin are staff accounts (no session, department or upazila), like the ones
// admins create on Manage > Staff. Passwords: MEMBER_PASSWORD / STAFF_PASSWORD in seed-lib.mjs.
// Existing usernames are left unchanged, so it is safe to run again.
import { connect, hasher, idByName, insertUser, MEMBER_PASSWORD, placeholderEmail, STAFF_PASSWORD } from './seed-lib.mjs';

const db = await connect();
try {
  const member = {
    username: 'sadia.islam',
    email: placeholderEmail('sadia.islam'),
    full_name: 'Sadia Islam',
    role: 'member',
    session: '2021-22',
    department_id: await idByName(db, 'department', 'Computer Science & Engineering (CSE)'),
    upazila_id: await idByName(db, 'upazila', 'Mymensingh Sadar'),
    phone: '01700000001',
    address: 'Tilagarh, Sylhet',
  };
  const staff = [
    { username: 'moderator', email: placeholderEmail('moderator'), full_name: 'Moderator', role: 'moderator' },
    { username: 'admin', email: placeholderEmail('admin'), full_name: 'Admin', role: 'admin' },
  ];

  for (const account of [member, ...staff]) {
    const password = account.role === 'member' ? MEMBER_PASSWORD : STAFF_PASSWORD;
    const { created } = await insertUser(db, account, await hasher.hash(password));
    console.log(`${account.username}: ${created ? `created as ${account.role}` : 'already exists, left unchanged'}`);
  }
} finally {
  await db.end();
}
