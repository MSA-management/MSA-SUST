import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, getTableColumns, or, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { users } from '../db/schema.js';
import type { AuthUser } from './user.types.js';

// Every column except the hash: the hash never leaves this repository.
const { passwordHash: _hash, ...publicColumns } = getTableColumns(users);

export type NewUser = typeof users.$inferInsert;

@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** The user if their account can be used (not suspended or deleted). */
  async findActiveById(id: number): Promise<AuthUser | null> {
    const [user] = await this.db
      .select(publicColumns)
      .from(users)
      .where(and(eq(users.id, id), eq(users.status, 'active')));
    return user ?? null;
  }

  /** Looks a login up by username or email, case-insensitively. */
  async findCredentials(login: string): Promise<{ user: AuthUser; passwordHash: string } | null> {
    const value = login.trim().toLowerCase();
    const [row] = await this.db
      .select()
      .from(users)
      .where(or(sql`lower(${users.username}) = ${value}`, sql`lower(${users.email}) = ${value}`));
    if (!row) return null;
    const { passwordHash, ...user } = row;
    return { user, passwordHash };
  }

  async findPasswordHash(id: number): Promise<string | null> {
    const [row] = await this.db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, id));
    return row?.passwordHash ?? null;
  }

  /** Inserts a user. Throws the database error on a duplicate username or email. */
  async create(values: NewUser): Promise<AuthUser> {
    const [user] = await this.db.insert(users).values(values).returning(publicColumns);
    return user!;
  }

  /** Updates profile fields of an active user and returns the updated user. */
  async updateProfile(id: number, changes: Partial<NewUser>): Promise<AuthUser | null> {
    const [user] = await this.db
      .update(users)
      .set(changes)
      .where(and(eq(users.id, id), eq(users.status, 'active')))
      .returning(publicColumns);
    return user ?? null;
  }

  /** Soft delete: the row stays, but the account can't log in and leaves the directory. */
  async softDelete(id: number) {
    await this.db.update(users).set({ status: 'deleted' }).where(eq(users.id, id));
  }

  async updatePassword(id: number, passwordHash: string, mustChangePassword: boolean) {
    await this.db.update(users).set({ passwordHash, mustChangePassword }).where(eq(users.id, id));
  }
}
