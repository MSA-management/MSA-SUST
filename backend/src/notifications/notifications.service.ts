import { Injectable } from '@nestjs/common';
import { and, eq, inArray, notInArray } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { notificationPreferences, notifications, users } from '../db/schema.js';

/** The database or an open transaction. */
type Executor = Pick<Database, 'insert' | 'select'>;

export type NotificationMessage = {
  type: string; // e.g. "event.published"
  title: string;
  body: string;
  link?: string; // in-app path, e.g. "/events/12"
};

/**
 * Types members can switch off (plan.md, Module 8). Everything else always arrives.
 */
export const OPTIONAL_TYPES = new Set([
  'event.published',
  'event.reminder',
  'committee.published',
  'announcement',
]);

/**
 * In-app notifications: one row per recipient, written in the caller's transaction.
 * The bell UI and the 24-hour reminder job come in Phase 4; the rows are written now.
 */
@Injectable()
export class NotificationsService {
  async notifyUsers(tx: Executor, userIds: number[], message: NotificationMessage) {
    const unique = [...new Set(userIds)];
    if (unique.length === 0) return;

    let recipients = unique;
    if (OPTIONAL_TYPES.has(message.type)) {
      const optedOut = await tx
        .select({ userId: notificationPreferences.userId })
        .from(notificationPreferences)
        .where(
          and(
            eq(notificationPreferences.type, message.type),
            eq(notificationPreferences.enabled, false),
            inArray(notificationPreferences.userId, unique),
          ),
        );
      const skip = new Set(optedOut.map((r) => r.userId));
      recipients = unique.filter((id) => !skip.has(id));
    }
    if (recipients.length === 0) return;

    await tx.insert(notifications).values(
      recipients.map((userId) => ({
        userId,
        type: message.type,
        title: message.title,
        body: message.body,
        link: message.link ?? null,
      })),
    );
  }

  /** Every active user with one of the given roles. */
  async notifyRoles(
    tx: Executor,
    roles: ('member' | 'moderator' | 'admin')[],
    message: NotificationMessage,
    exceptUserIds: number[] = [],
  ) {
    const conditions = [eq(users.status, 'active'), inArray(users.role, roles)];
    if (exceptUserIds.length) conditions.push(notInArray(users.id, exceptUserIds));
    const rows = await tx.select({ id: users.id }).from(users).where(and(...conditions));
    await this.notifyUsers(
      tx,
      rows.map((r) => r.id),
      message,
    );
  }
}
