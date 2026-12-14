import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, desc, eq, gt, inArray, isNotNull, like, lte, or } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import {
  eventMatches,
  eventPaymentAccounts,
  eventRegistrations,
  events,
  eventUpdates,
  notifications,
  users,
} from '../db/schema.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { ImageUploadService } from '../uploads/image-upload.service.js';
import type { AuthUser } from '../users/user.types.js';
import type { EventInput } from './events.schemas.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type EventRow = typeof events.$inferSelect;

/** A published event's edit waiting for admin approval. */
export type PendingRevision = { data: EventInput; submittedBy: number; submittedAt: string };

/** Registrations that hold a seat. */
export const ACTIVE_REGISTRATION = ['pending', 'confirmed'] as const;

const isStaff = (user: AuthUser | null) => user?.role === 'moderator' || user?.role === 'admin';

/** The columns an EventInput fills (payment accounts live in their own table). */
function eventColumns(input: EventInput) {
  return {
    title: input.title,
    type: input.type,
    description: input.description,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    venue: input.venue,
    coverUrl: input.coverUrl,
    capacity: input.capacity,
    fee: input.fee,
    registrationDeadline: input.registrationDeadline,
  };
}

/**
 * Events and their approval flow (plan.md, Module 3):
 * - A moderator creates an event: it is Pending until an admin approves (Published) or rejects it.
 * - Editing a Pending or Rejected event changes it directly (a rejected one goes back to Pending).
 * - Editing a Published event saves a pending revision; the live event stays as it is until an
 *   admin approves the revision.
 * - Cancelling takes effect at once. Every step is audit-logged and notifies the right people.
 */
@Injectable()
export class EventsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly images: ImageUploadService,
  ) {}

  // ---------- Reading ----------

  /** Public listing: published and cancelled events, upcoming (or running) or past. */
  list(when: 'upcoming' | 'past') {
    const now = new Date();
    const visible = inArray(events.status, ['published', 'cancelled']);
    const query = this.db
      .select({
        id: events.id,
        title: events.title,
        type: events.type,
        startsAt: events.startsAt,
        endsAt: events.endsAt,
        venue: events.venue,
        coverUrl: events.coverUrl,
        fee: events.fee,
        capacity: events.capacity,
        status: events.status,
      })
      .from(events);
    return when === 'upcoming'
      ? query.where(and(visible, gt(events.endsAt, now))).orderBy(asc(events.startsAt)).limit(100)
      : query.where(and(visible, lte(events.endsAt, now))).orderBy(desc(events.startsAt)).limit(100);
  }

  /** For moderators and admins: events waiting for approval, rejected, or with a pending edit. */
  listInReview() {
    return this.db
      .select({
        id: events.id,
        title: events.title,
        startsAt: events.startsAt,
        venue: events.venue,
        status: events.status,
        rejectionReason: events.rejectionReason,
        hasPendingRevision: isNotNull(events.pendingRevision),
        createdBy: users.fullName,
        updatedAt: events.updatedAt,
      })
      .from(events)
      .innerJoin(users, eq(users.id, events.createdBy))
      .where(
        or(inArray(events.status, ['pending', 'rejected']), isNotNull(events.pendingRevision)),
      )
      .orderBy(desc(events.updatedAt));
  }

  /** One event with everything its page shows. Pending/rejected events are staff-only. */
  async get(id: number, viewer: AuthUser | null) {
    const [event] = await this.db.select().from(events).where(eq(events.id, id));
    if (!event || (!isStaff(viewer) && !['published', 'cancelled'].includes(event.status))) {
      throw new NotFoundException('Event not found');
    }

    const [paymentAccounts, updates, [seats], myRegistration] = await Promise.all([
      this.db
        .select({
          id: eventPaymentAccounts.id,
          provider: eventPaymentAccounts.provider,
          accountNumber: eventPaymentAccounts.accountNumber,
        })
        .from(eventPaymentAccounts)
        .where(eq(eventPaymentAccounts.eventId, id))
        .orderBy(asc(eventPaymentAccounts.id)),
      this.db
        .select({ id: eventUpdates.id, text: eventUpdates.text, createdAt: eventUpdates.createdAt })
        .from(eventUpdates)
        .where(eq(eventUpdates.eventId, id))
        .orderBy(desc(eventUpdates.createdAt)),
      this.db
        .select({ n: count() })
        .from(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.eventId, id),
            inArray(eventRegistrations.status, [...ACTIVE_REGISTRATION]),
          ),
        ),
      viewer
        ? this.db
            .select({
              status: eventRegistrations.status,
              paymentAccountId: eventRegistrations.paymentAccountId,
              transactionId: eventRegistrations.transactionId,
              senderAccount: eventRegistrations.senderAccount,
              rejectionReason: eventRegistrations.rejectionReason,
            })
            .from(eventRegistrations)
            .where(and(eq(eventRegistrations.eventId, id), eq(eventRegistrations.userId, viewer.id)))
            .then((rows) => rows[0] ?? null)
        : null,
    ]);

    const taken = seats?.n ?? 0;
    const { pendingRevision, ...live } = event;
    return {
      ...live,
      // Moderators see why it was rejected and what edit is waiting; others don't.
      rejectionReason: isStaff(viewer) ? event.rejectionReason : null,
      pendingRevision: isStaff(viewer) ? (pendingRevision as PendingRevision | null) : null,
      paymentAccounts,
      updates,
      seatsTaken: taken,
      spotsLeft: event.capacity === null ? null : Math.max(0, event.capacity - taken),
      registration: registrationWindow(event, taken),
      myRegistration,
    };
  }

  // ---------- Moderator actions ----------

  async create(actor: AuthUser, input: EventInput) {
    this.checkCover(input);
    return this.db.transaction(async (tx) => {
      const [event] = await tx
        .insert(events)
        .values({ ...eventColumns(input), status: 'pending', createdBy: actor.id })
        .returning();
      await this.syncPaymentAccounts(tx, event!.id, input.paymentAccounts);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'event.create',
        targetType: 'event',
        targetId: event!.id,
        summary: `Created event "${event!.title}" (waiting for approval)`,
        after: input,
      });
      await this.notifications.notifyRoles(tx, ['admin'], {
        type: 'event.submitted',
        title: 'New event to approve',
        body: `${actor.fullName} submitted "${event!.title}".`,
        link: '/manage/approvals',
      });
      return { id: event!.id, status: event!.status };
    });
  }

  async update(actor: AuthUser, id: number, input: EventInput) {
    this.checkCover(input);
    return this.db.transaction(async (tx) => {
      const event = await this.lock(tx, id);
      if (event.status === 'cancelled') throw new ConflictException('A cancelled event can’t be edited');

      if (event.status === 'published') {
        const revision: PendingRevision = {
          data: input,
          submittedBy: actor.id,
          submittedAt: new Date().toISOString(),
        };
        await tx
          .update(events)
          .set({ pendingRevision: revision, rejectionReason: null })
          .where(eq(events.id, id));
        await this.audit.record(tx, {
          actorId: actor.id,
          action: 'event.edit',
          targetType: 'event',
          targetId: id,
          summary: `Submitted an edit of "${event.title}" for approval`,
          before: await this.snapshot(tx, event),
          after: input,
        });
        await this.notifications.notifyRoles(tx, ['admin'], {
          type: 'event.revision_submitted',
          title: 'Event edit to approve',
          body: `${actor.fullName} edited "${event.title}". The live page is unchanged until you approve.`,
          link: '/manage/approvals',
        });
        return { id, status: event.status, pendingRevision: true };
      }

      // Pending or rejected: change it directly; a rejected event is resubmitted.
      const before = await this.snapshot(tx, event);
      await tx
        .update(events)
        .set({ ...eventColumns(input), status: 'pending', rejectionReason: null })
        .where(eq(events.id, id));
      await this.syncPaymentAccounts(tx, id, input.paymentAccounts);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'event.edit',
        targetType: 'event',
        targetId: id,
        summary:
          event.status === 'rejected'
            ? `Edited and resubmitted "${input.title}"`
            : `Edited "${input.title}" (still waiting for approval)`,
        before,
        after: input,
      });
      if (event.status === 'rejected') {
        await this.notifications.notifyRoles(tx, ['admin'], {
          type: 'event.submitted',
          title: 'Event resubmitted',
          body: `${actor.fullName} resubmitted "${input.title}".`,
          link: '/manage/approvals',
        });
      }
      return { id, status: 'pending' as const, pendingRevision: false };
    });
  }

  /**
   * A moderator closes registration by hand (any time), or opens it again. Reopening a sports
   * event is refused once its match schedule exists, so no team can join after the fixtures.
   */
  async setRegistrationClosed(actor: AuthUser, id: number, closed: boolean) {
    return this.db.transaction(async (tx) => {
      const event = await this.lock(tx, id);
      if (event.status !== 'pending' && event.status !== 'published') {
        throw new ConflictException('Only pending or published events take registrations');
      }
      if (!closed && event.type === 'sports') {
        const [match] = await tx
          .select({ id: eventMatches.id })
          .from(eventMatches)
          .where(eq(eventMatches.eventId, id))
          .limit(1);
        if (match) throw new ConflictException('Clear the match schedule before opening registration again');
      }
      if (!!event.registrationClosedAt === closed) return { registrationClosedAt: event.registrationClosedAt };
      const registrationClosedAt = closed ? new Date() : null;
      await tx.update(events).set({ registrationClosedAt }).where(eq(events.id, id));
      await this.audit.record(tx, {
        actorId: actor.id,
        action: closed ? 'event.registration_close' : 'event.registration_open',
        targetType: 'event',
        targetId: id,
        summary: `${closed ? 'Closed' : 'Opened'} registration for "${event.title}"`,
      });
      return { registrationClosedAt };
    });
  }

  /** Seats held (pending + confirmed) and whether registration is open now. */
  async window(tx: Pick<Database, 'select'>, event: EventRow) {
    const [seats] = await tx
      .select({ n: count() })
      .from(eventRegistrations)
      .where(
        and(eq(eventRegistrations.eventId, event.id), inArray(eventRegistrations.status, [...ACTIVE_REGISTRATION])),
      );
    return registrationWindow(event, seats?.n ?? 0);
  }

  async cancel(actor: AuthUser, id: number) {
    return this.db.transaction(async (tx) => {
      const event = await this.lock(tx, id);
      if (event.status !== 'pending' && event.status !== 'published') {
        throw new ConflictException('Only pending or published events can be cancelled');
      }
      await tx
        .update(events)
        .set({ status: 'cancelled', pendingRevision: null })
        .where(eq(events.id, id));
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'event.cancel',
        targetType: 'event',
        targetId: id,
        summary: `Cancelled "${event.title}"`,
        before: { status: event.status },
        after: { status: 'cancelled' },
      });
      await this.notifications.notifyUsers(tx, await this.registrantIds(tx, id), {
        type: 'event.cancelled',
        title: 'Event cancelled',
        body: `"${event.title}" has been cancelled.`,
        link: `/events/${id}`,
      });
    });
  }

  /**
   * Delete an event for good, in any state. Its registrations, payment accounts, update notes
   * and budget go with it (cascade). People still registered are told; old notifications that
   * link to the event are removed so they don't lead to a missing page.
   */
  async remove(actor: AuthUser, id: number) {
    await this.db.transaction(async (tx) => {
      const event = await this.lock(tx, id);
      const registrants = await this.registrantIds(tx, id);
      await tx.delete(events).where(eq(events.id, id));
      await tx
        .delete(notifications)
        .where(
          or(
            eq(notifications.link, `/events/${id}`),
            like(notifications.link, `/events/${id}/%`),
            like(notifications.link, `/events/${id}#%`),
          ),
        );
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'event.delete',
        targetType: 'event',
        targetId: id,
        summary: `Deleted "${event.title}"${registrants.length ? ` (${registrants.length} registered)` : ''}`,
        before: { title: event.title, status: event.status, startsAt: event.startsAt },
      });
      await this.notifications.notifyUsers(tx, registrants, {
        type: 'event.cancelled',
        title: 'Event deleted',
        body: `"${event.title}" has been removed by the organisers.`,
      });
    });
  }

  /** A short note on the event page. No approval needed; registrants are notified. */
  async addUpdate(actor: AuthUser, id: number, text: string) {
    return this.db.transaction(async (tx) => {
      const event = await this.lock(tx, id);
      if (event.status !== 'published') {
        throw new ConflictException('Update notes can only be posted on published events');
      }
      const [note] = await tx
        .insert(eventUpdates)
        .values({ eventId: id, text, createdBy: actor.id })
        .returning({ id: eventUpdates.id, text: eventUpdates.text, createdAt: eventUpdates.createdAt });
      await this.notifications.notifyUsers(tx, await this.registrantIds(tx, id), {
        type: 'event.update_note',
        title: `Update: ${event.title}`,
        body: text.length > 140 ? `${text.slice(0, 137)}...` : text,
        link: `/events/${id}`,
      });
      return note!;
    });
  }

  // ---------- Admin approval ----------

  async approve(actor: AuthUser, id: number) {
    return this.db.transaction(async (tx) => {
      const event = await this.lock(tx, id);

      if (event.status === 'pending') {
        await tx
          .update(events)
          .set({ status: 'published', approvedBy: actor.id, rejectionReason: null })
          .where(eq(events.id, id));
        await this.audit.record(tx, {
          actorId: actor.id,
          action: 'event.approve',
          targetType: 'event',
          targetId: id,
          summary: `Approved and published "${event.title}"`,
          before: { status: 'pending' },
          after: { status: 'published' },
        });
        await this.notifications.notifyUsers(tx, [event.createdBy], {
          type: 'event.approved',
          title: 'Event approved',
          body: `"${event.title}" is now published.`,
          link: `/events/${id}`,
        });
        await this.notifications.notifyRoles(
          tx,
          ['member', 'moderator', 'admin'],
          {
            type: 'event.published',
            title: 'New event',
            body: `${event.title} · ${event.venue}`,
            link: `/events/${id}`,
          },
          [actor.id],
        );
        return { id, status: 'published' as const };
      }

      const revision = event.pendingRevision as PendingRevision | null;
      if (event.status === 'published' && revision) {
        const before = await this.snapshot(tx, event);
        const data = parseRevision(revision.data);
        await tx
          .update(events)
          .set({ ...eventColumns(data), pendingRevision: null, rejectionReason: null, approvedBy: actor.id })
          .where(eq(events.id, id));
        await this.syncPaymentAccounts(tx, id, data.paymentAccounts);
        await this.audit.record(tx, {
          actorId: actor.id,
          action: 'event.approve',
          targetType: 'event',
          targetId: id,
          summary: `Approved the edit of "${data.title}"`,
          before,
          after: revision.data,
        });
        await this.notifications.notifyUsers(tx, [revision.submittedBy], {
          type: 'event.approved',
          title: 'Event edit approved',
          body: `Your changes to "${data.title}" are live.`,
          link: `/events/${id}`,
        });
        await this.notifications.notifyUsers(tx, await this.registrantIds(tx, id), {
          type: 'event.changed',
          title: 'Event details changed',
          body: `"${data.title}" was updated. Check the new details.`,
          link: `/events/${id}`,
        });
        return { id, status: 'published' as const };
      }

      throw new ConflictException('Nothing to approve on this event');
    });
  }

  async reject(actor: AuthUser, id: number, reason: string) {
    return this.db.transaction(async (tx) => {
      const event = await this.lock(tx, id);
      const revision = event.pendingRevision as PendingRevision | null;

      if (event.status === 'pending') {
        await tx
          .update(events)
          .set({ status: 'rejected', rejectionReason: reason })
          .where(eq(events.id, id));
        await this.notifications.notifyUsers(tx, [event.createdBy], {
          type: 'event.rejected',
          title: 'Event not approved',
          body: `"${event.title}": ${reason}`,
          link: `/events/${id}`,
        });
      } else if (event.status === 'published' && revision) {
        // The live event stays; only the edit is dropped.
        await tx
          .update(events)
          .set({ pendingRevision: null, rejectionReason: reason })
          .where(eq(events.id, id));
        await this.notifications.notifyUsers(tx, [revision.submittedBy], {
          type: 'event.rejected',
          title: 'Event edit not approved',
          body: `Your changes to "${event.title}" were not approved: ${reason}`,
          link: `/events/${id}`,
        });
      } else {
        throw new ConflictException('Nothing to reject on this event');
      }

      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'event.reject',
        targetType: 'event',
        targetId: id,
        summary: `Rejected ${revision ? 'the edit of ' : ''}"${event.title}": ${reason}`,
        before: revision ? revision.data : { status: event.status },
        after: { reason },
      });
      return { id };
    });
  }

  // ---------- Helpers ----------

  /** Loads and locks the event row for the rest of the transaction. */
  async lock(tx: Tx, id: number): Promise<EventRow> {
    const [event] = await tx.select().from(events).where(eq(events.id, id)).for('update');
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  /** Users holding a seat (pending or confirmed): they hear about changes. */
  async registrantIds(tx: Tx, eventId: number) {
    const rows = await tx
      .select({ userId: eventRegistrations.userId })
      .from(eventRegistrations)
      .where(
        and(
          eq(eventRegistrations.eventId, eventId),
          inArray(eventRegistrations.status, [...ACTIVE_REGISTRATION]),
        ),
      );
    return rows.map((r) => r.userId);
  }

  private checkCover(input: EventInput) {
    if (input.coverUrl) this.images.assertOwnUrl('event', input.coverUrl, 'coverUrl');
  }

  /** The live event as an EventInput, for audit "before" values. */
  private async snapshot(tx: Tx, event: EventRow) {
    const accounts = await tx
      .select({
        id: eventPaymentAccounts.id,
        provider: eventPaymentAccounts.provider,
        accountNumber: eventPaymentAccounts.accountNumber,
      })
      .from(eventPaymentAccounts)
      .where(eq(eventPaymentAccounts.eventId, event.id));
    return { ...eventColumns(event as unknown as EventInput), paymentAccounts: accounts };
  }

  /**
   * Makes the event's payment accounts match the list: existing ids are updated, new ones
   * inserted, missing ones deleted (registrations that used a deleted account keep their
   * transaction details; their account link becomes empty).
   */
  private async syncPaymentAccounts(tx: Tx, eventId: number, accounts: EventInput['paymentAccounts']) {
    const existing = await tx
      .select()
      .from(eventPaymentAccounts)
      .where(eq(eventPaymentAccounts.eventId, eventId));
    const existingIds = new Set(existing.map((a) => a.id));
    const keep = new Set<number>();

    for (const account of accounts) {
      // Match by id, or else by the same provider and number, so an unchanged account keeps
      // its id (and registrations keep their link to it).
      const matchId =
        account.id && existingIds.has(account.id) && !keep.has(account.id)
          ? account.id
          : existing.find(
              (a) =>
                !keep.has(a.id) &&
                a.provider === account.provider &&
                a.accountNumber === account.accountNumber,
            )?.id;
      if (matchId) {
        keep.add(matchId);
        await tx
          .update(eventPaymentAccounts)
          .set({ provider: account.provider, accountNumber: account.accountNumber })
          .where(eq(eventPaymentAccounts.id, matchId));
      } else {
        await tx
          .insert(eventPaymentAccounts)
          .values({ eventId, provider: account.provider, accountNumber: account.accountNumber });
      }
    }
    const remove = [...existingIds].filter((id) => !keep.has(id));
    if (remove.length) {
      await tx.delete(eventPaymentAccounts).where(inArray(eventPaymentAccounts.id, remove));
    }
  }
}

/** A revision is stored as JSON: dates come back as strings. */
function parseRevision(data: EventInput): EventInput {
  return {
    ...data,
    type: data.type ?? 'other', // revisions saved before event types existed
    startsAt: new Date(data.startsAt),
    endsAt: new Date(data.endsAt),
    registrationDeadline: data.registrationDeadline ? new Date(data.registrationDeadline) : null,
  };
}

/** Whether members can register now, and if not, why. */
export function registrationWindow(event: EventRow, seatsTaken: number, now = new Date()) {
  if (event.status !== 'published') return { open: false as const, reason: 'not_published' as const };
  if (event.endsAt <= now) return { open: false as const, reason: 'ended' as const };
  if (event.registrationClosedAt) return { open: false as const, reason: 'closed' as const };
  if (event.registrationDeadline && event.registrationDeadline <= now) {
    return { open: false as const, reason: 'deadline_passed' as const };
  }
  if (event.capacity !== null && seatsTaken >= event.capacity) {
    return { open: false as const, reason: 'full' as const };
  }
  return { open: true as const, reason: null };
}
