import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { SkipThrottle } from '@nestjs/throttler';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, count, desc, eq, isNull, lt } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../db/database.js';
import { notificationPreferences, notifications } from '../db/schema.js';
import { OPTIONAL_TYPES } from './notifications.service.js';

const idSchema = z.coerce.number().int().positive();
const listSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  before: z.coerce.number().int().positive().optional(), // cursor: older than this id
});
const preferencesSchema = z.record(z.string(), z.boolean());

/** The signed-in member's own notifications. The bell polls `summary` every 60 seconds. */
@Can.Anyone()
@Controller('notifications')
export class NotificationsController {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  @Get()
  async list(@CurrentUser('id') userId: number, @Query({ schema: listSchema }) q: z.infer<typeof listSchema>) {
    const conditions = [eq(notifications.userId, userId)];
    if (q.before) conditions.push(lt(notifications.id, q.before));
    const rows = await this.db
      .select()
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.id))
      .limit(q.limit + 1);
    return { items: rows.slice(0, q.limit), nextBefore: rows.length > q.limit ? rows[q.limit - 1]!.id : null };
  }

  /** Unread count only: cheap enough to poll. */
  @SkipThrottle()
  @Get('unread-count')
  async unreadCount(@CurrentUser('id') userId: number) {
    const [row] = await this.db
      .select({ n: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
    return { unread: row?.n ?? 0 };
  }

  @Post('read-all')
  @HttpCode(204)
  async readAll(@CurrentUser('id') userId: number) {
    await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  }

  @Post(':id/read')
  @HttpCode(204)
  async read(@CurrentUser('id') userId: number, @Param('id', { schema: idSchema }) id: number) {
    await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId), isNull(notifications.readAt)));
  }

  /** The switchable types and whether each is on. Missing row = on. */
  @Get('preferences')
  async preferences(@CurrentUser('id') userId: number) {
    const rows = await this.db
      .select({ type: notificationPreferences.type, enabled: notificationPreferences.enabled })
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId));
    const saved = new Map(rows.map((r) => [r.type, r.enabled]));
    return Object.fromEntries([...OPTIONAL_TYPES].map((t) => [t, saved.get(t) ?? true]));
  }

  @Put('preferences')
  async setPreferences(@CurrentUser('id') userId: number, @Body({ schema: preferencesSchema }) body: Record<string, boolean>) {
    const entries = Object.entries(body).filter(([type]) => OPTIONAL_TYPES.has(type));
    for (const [type, enabled] of entries) {
      await this.db
        .insert(notificationPreferences)
        .values({ userId, type, enabled })
        .onConflictDoUpdate({
          target: [notificationPreferences.userId, notificationPreferences.type],
          set: { enabled },
        });
    }
    return this.preferences(userId);
  }
}
