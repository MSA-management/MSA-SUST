import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gt, isNull, lt, lte } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { eventRegistrations, events, notifications } from '../db/schema.js';
import { NotificationsService } from './notifications.service.js';

/**
 * Hourly jobs (plan.md, Module 8):
 * - events starting within the next 24 hours get one reminder per confirmed registrant;
 *   `event.reminder_sent_at` makes sure it is sent once, even if the job runs again;
 * - events that ended in the last 7 days ask their confirmed registrants for feedback once
 *   (`event.feedback_requested_at`);
 * - notifications older than 90 days are deleted.
 * With one backend instance this is enough; more instances would need a lock.
 */
@Injectable()
export class RemindersJob {
  private readonly logger = new Logger(RemindersJob.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async run() {
    try {
      const sent = await this.sendReminders();
      const asked = await this.requestFeedback();
      const removed = await this.deleteOld();
      if (sent || asked || removed) {
        this.logger.log(`Reminders for ${sent} event(s); feedback asked for ${asked}; deleted ${removed} old notification(s)`);
      }
    } catch (error) {
      this.logger.error('Hourly notification job failed', error as Error);
    }
  }

  /** Returns how many events got reminders. */
  async sendReminders(now = new Date()) {
    const in24h = new Date(now.getTime() + 24 * 3_600_000);
    const due = await this.db
      .select({ id: events.id })
      .from(events)
      .where(and(eq(events.status, 'published'), isNull(events.reminderSentAt), gt(events.startsAt, now), lte(events.startsAt, in24h)));

    for (const { id } of due) {
      await this.db.transaction(async (tx) => {
        // Claim the event first: a second run finds reminder_sent_at set and skips it.
        const [event] = await tx
          .update(events)
          .set({ reminderSentAt: now })
          .where(and(eq(events.id, id), isNull(events.reminderSentAt)))
          .returning({ title: events.title, venue: events.venue });
        if (!event) return;
        const registrants = await tx
          .select({ userId: eventRegistrations.userId })
          .from(eventRegistrations)
          .where(and(eq(eventRegistrations.eventId, id), eq(eventRegistrations.status, 'confirmed')));
        await this.notifications.notifyUsers(
          tx,
          registrants.map((r) => r.userId),
          { type: 'event.reminder', title: 'Tomorrow: ' + event.title, body: `Starts within 24 hours at ${event.venue}.`, link: `/events/${id}` },
        );
      });
    }
    return due.length;
  }

  /** Returns how many events asked for feedback. */
  async requestFeedback(now = new Date()) {
    const weekAgo = new Date(now.getTime() - 7 * 24 * 3_600_000);
    const due = await this.db
      .select({ id: events.id })
      .from(events)
      .where(and(eq(events.status, 'published'), isNull(events.feedbackRequestedAt), lte(events.endsAt, now), gt(events.endsAt, weekAgo)));

    for (const { id } of due) {
      await this.db.transaction(async (tx) => {
        const [event] = await tx
          .update(events)
          .set({ feedbackRequestedAt: now })
          .where(and(eq(events.id, id), isNull(events.feedbackRequestedAt)))
          .returning({ title: events.title });
        if (!event) return;
        const registrants = await tx
          .select({ userId: eventRegistrations.userId })
          .from(eventRegistrations)
          .where(and(eq(eventRegistrations.eventId, id), eq(eventRegistrations.status, 'confirmed')));
        await this.notifications.notifyUsers(
          tx,
          registrants.map((r) => r.userId),
          { type: 'event.feedback', title: `How was ${event.title}?`, body: 'Rate the event and tell the organisers what to improve.', link: `/events/${id}#feedback` },
        );
      });
    }
    return due.length;
  }

  async deleteOld(now = new Date()) {
    const cutoff = new Date(now.getTime() - 90 * 24 * 3_600_000);
    const removed = await this.db.delete(notifications).where(lt(notifications.createdAt, cutoff)).returning({ id: notifications.id });
    return removed.length;
  }
}
