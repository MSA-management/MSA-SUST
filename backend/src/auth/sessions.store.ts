import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { AuthenticationStorage, type SessionRecord, type SessionStore } from '@nestjs/authentication';
import { and, eq, lt } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { sessions } from '../db/schema.js';

type SessionRow = typeof sessions.$inferSelect;

/** Keeps login sessions in PostgreSQL so they survive restarts. */
@Injectable()
export class SessionsStore implements SessionStore {
  constructor(@InjectDrizzle() private readonly db: Database, storage: AuthenticationStorage) {
    storage.registerSource({ sessions: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const [row] = await this.db.select().from(sessions).where(eq(sessions.id, id));
    return row ? toRecord(row) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    // Good moment to drop expired sessions, so the table stays small.
    await this.db.delete(sessions).where(lt(sessions.expiresAt, record.createdAt));
    await this.db.insert(sessions).values({
      id: record.id,
      userId: Number(record.userId),
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      lastActiveAt: record.lastActiveAt,
      mfa: record.mfa ?? null,
      metadata: record.metadata ?? null,
    });
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    // One conditional write: never revives a deleted session, only moves forward.
    await this.db
      .update(sessions)
      .set({ lastActiveAt })
      .where(and(eq(sessions.id, id), lt(sessions.lastActiveAt, lastActiveAt)));
  }

  async deleteSession(id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(sessions)
      .where(eq(sessions.id, id))
      .returning({ id: sessions.id });
    return deleted.length > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, Number(userId)));
    return rows.map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.userId, Number(userId)));
  }
}

function toRecord(row: SessionRow): SessionRecord {
  const record: SessionRecord = {
    id: row.id,
    userId: String(row.userId),
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    lastActiveAt: row.lastActiveAt,
  };
  // Optional fields must be absent, not null.
  if (row.mfa === 'pending' || row.mfa === 'verified') record.mfa = row.mfa;
  if (row.metadata) record.metadata = row.metadata;
  return record;
}
