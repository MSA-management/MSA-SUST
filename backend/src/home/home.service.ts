import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, eq, gt, lt } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { committeeSessions, events, users } from '../db/schema.js';

/** Home page numbers, counted from the database so nobody updates them by hand. */
@Injectable()
export class HomeService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async summary() {
    const now = new Date();
    const [[members], [eventsHeld], [committee], upcomingEvents] = await Promise.all([
      this.db
        .select({ n: count() })
        .from(users)
        .where(and(eq(users.status, 'active'), eq(users.role, 'member'))),
      // Completed = published and its end time has passed (cancelled events don't count).
      this.db
        .select({ n: count() })
        .from(events)
        .where(and(eq(events.status, 'published'), lt(events.endsAt, now))),
      this.db
        .select({ name: committeeSessions.name })
        .from(committeeSessions)
        .where(and(eq(committeeSessions.isCurrent, true), eq(committeeSessions.status, 'approved'))),
      // Upcoming or still running.
      this.db
        .select({
          id: events.id,
          title: events.title,
          startsAt: events.startsAt,
          endsAt: events.endsAt,
          venue: events.venue,
          coverUrl: events.coverUrl,
        })
        .from(events)
        .where(and(eq(events.status, 'published'), gt(events.endsAt, now)))
        .orderBy(asc(events.startsAt))
        .limit(3),
    ]);

    return {
      stats: {
        members: members?.n ?? 0,
        eventsHeld: eventsHeld?.n ?? 0,
        currentCommittee: committee?.name ?? null,
      },
      upcomingEvents,
    };
  }
}
