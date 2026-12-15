// Shared helpers for the seed scripts: database connection, password hashing (the same scrypt
// hasher the API uses) and the fixed development passwords.
import { PasswordHasher } from '@nestjs/authentication';
import pg from 'pg';

process.loadEnvFile('.env');

export const hasher = new PasswordHasher();

/** Development passwords for every seeded account. Change them before launch. */
export const MEMBER_PASSWORD = '1234Qw';
export const STAFF_PASSWORD = '1234Qwer';

/**
 * Placeholder address for an account without a real one: the username without dots plus a
 * number, at gmail.com ("hasin.ishrak" -> "hasinishrak4821@gmail.com"). The number comes from
 * the username, so reruns give the same address. Kept hidden on profiles; replace with real ones.
 */
export function placeholderEmail(username) {
  let hash = 0;
  for (const ch of username) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return `${username.replace(/[^a-z0-9]/gi, '').toLowerCase()}${100 + (hash % 9900)}@gmail.com`;
}

export async function connect() {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  return db;
}

/** id of a list entry by name, or throws (lists come from the migrations). */
export async function idByName(db, table, name) {
  const { rows } = await db.query(`select id from "${table}" where name = $1`, [name]);
  if (!rows[0]) throw new Error(`Missing ${table} "${name}". Run npm run db:migrate first.`);
  return rows[0].id;
}

/**
 * Inserts a user unless the username is taken. Returns { id, created }.
 * Member fields (session, department, upazila...) are left empty for staff accounts.
 */
export async function insertUser(db, user, passwordHash) {
  const { rows: found } = await db.query('select id from "user" where lower(username) = lower($1)', [user.username]);
  if (found[0]) return { id: found[0].id, created: false };
  const columns = { ...user, password_hash: passwordHash };
  const names = Object.keys(columns);
  const { rows } = await db.query(
    `insert into "user" (${names.map((n) => `"${n}"`).join(', ')})
     values (${names.map((_, i) => `$${i + 1}`).join(', ')}) returning id`,
    Object.values(columns),
  );
  return { id: rows[0].id, created: true };
}
