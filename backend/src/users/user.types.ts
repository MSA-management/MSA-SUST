import type { users } from '../db/schema.js';

type UserRow = typeof users.$inferSelect;

/** A user as the rest of the app sees it: everything except the password hash. */
export type AuthUser = Omit<UserRow, 'passwordHash'>;

export type Role = UserRow['role'];
