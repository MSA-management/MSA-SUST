import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, eq, ilike, inArray, isNotNull, ne, or } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import {
  departments,
  eventPaymentAccounts,
  eventRegistrations,
  events,
  users,
} from '../db/schema.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { AuthUser } from '../users/user.types.js';
import type { PaymentInput } from './events.schemas.js';
import { ACTIVE_REGISTRATION, EventsService, registrationWindow } from './events.service.js';

const CLOSED_MESSAGE = {
  not_published: 'This event is not open for registration',
  ended: 'This event has ended',
  closed: 'Registration has been closed by the organisers',
  deadline_passed: 'The registration deadline has passed',
  full: 'This event is full',
} as const;

/**
 * Member registration and the moderator's payment checks (plan.md, Module 3).
 * Free event: registering confirms at once. Paid event: the member pays by MFS, sends the
 * transaction ID or sender number, and stays Pending until a moderator confirms or rejects.
 * Pending and confirmed registrations hold a seat; the seat check and the write happen in
 * one transaction with the event row locked, so two people can't take the last seat.
 */
@Injectable()
export class RegistrationsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly eventsService: EventsService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------- Member ----------

  /** Register, or re-register after cancelling or after a rejected payment. */
  async register(user: AuthUser, eventId: number, payment: PaymentInput | null) {
    if (user.role !== 'member') throw new ForbiddenException("Staff accounts don't register for events");
    return this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);

      const [existing] = await tx
        .select()
        .from(eventRegistrations)
        .where(and(eq(eventRegistrations.eventId, eventId), eq(eventRegistrations.userId, user.id)));
      if (existing && (ACTIVE_REGISTRATION as readonly string[]).includes(existing.status)) {
        throw new ConflictException('You are already registered');
      }

      const [seats] = await tx
        .select({ n: count() })
        .from(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.eventId, eventId),
            inArray(eventRegistrations.status, [...ACTIVE_REGISTRATION]),
          ),
        );
      const window = registrationWindow(event, seats?.n ?? 0);
      if (!window.open) throw new ConflictException(CLOSED_MESSAGE[window.reason]);

      let values: Partial<typeof eventRegistrations.$inferInsert>;
      if (event.fee === null) {
        values = { status: 'confirmed', paymentAccountId: null, transactionId: null, senderAccount: null };
      } else {
        if (!payment) {
          throw new BadRequestException(['paymentAccountId: Choose the account you paid to']);
        }
        const [account] = await tx
          .select({ id: eventPaymentAccounts.id })
          .from(eventPaymentAccounts)
          .where(
            and(
              eq(eventPaymentAccounts.id, payment.paymentAccountId),
              eq(eventPaymentAccounts.eventId, eventId),
            ),
          );
        if (!account) throw new BadRequestException(['paymentAccountId: Choose one of the listed accounts']);
        values = { status: 'pending', ...payment };
      }
      values.rejectionReason = null;

      const [registration] = existing
        ? await tx
            .update(eventRegistrations)
            .set(values)
            .where(eq(eventRegistrations.id, existing.id))
            .returning()
        : await tx
            .insert(eventRegistrations)
            .values({ eventId, userId: user.id, status: values.status!, ...values })
            .returning();

      if (registration!.status === 'pending') {
        await this.notifications.notifyRoles(tx, ['moderator'], {
          type: 'registration.submitted',
          title: 'Payment to verify',
          body: `${user.fullName} paid for "${event.title}".`,
          link: '/manage/payments',
        });
      }
      return { status: registration!.status };
    });
  }

  async cancel(user: AuthUser, eventId: number) {
    const [updated] = await this.db
      .update(eventRegistrations)
      .set({ status: 'cancelled' })
      .where(
        and(
          eq(eventRegistrations.eventId, eventId),
          eq(eventRegistrations.userId, user.id),
          inArray(eventRegistrations.status, [...ACTIVE_REGISTRATION]),
        ),
      )
      .returning({ id: eventRegistrations.id });
    if (!updated) throw new NotFoundException('You are not registered for this event');
  }

  // ---------- Moderator ----------

  /** Registrant list with search by name, username or email. */
  async registrants(eventId: number, search?: string) {
    await this.ensureEvent(eventId);
    const conditions = [
      eq(eventRegistrations.eventId, eventId),
      ne(eventRegistrations.status, 'cancelled'),
    ];
    if (search) {
      const like = `%${search.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
      conditions.push(
        or(ilike(users.fullName, like), ilike(users.username, like), ilike(users.email, like))!,
      );
    }
    return this.db
      .select({
        id: eventRegistrations.id,
        status: eventRegistrations.status,
        attended: eventRegistrations.attended,
        transactionId: eventRegistrations.transactionId,
        senderAccount: eventRegistrations.senderAccount,
        rejectionReason: eventRegistrations.rejectionReason,
        provider: eventPaymentAccounts.provider,
        paidTo: eventPaymentAccounts.accountNumber,
        registeredAt: eventRegistrations.createdAt,
        user: {
          id: users.id,
          fullName: users.fullName,
          username: users.username,
          email: users.email,
          session: users.session,
          department: departments.name,
        },
      })
      .from(eventRegistrations)
      .innerJoin(users, eq(users.id, eventRegistrations.userId))
      .leftJoin(departments, eq(departments.id, users.departmentId))
      .leftJoin(eventPaymentAccounts, eq(eventPaymentAccounts.id, eventRegistrations.paymentAccountId))
      .where(and(...conditions))
      .orderBy(asc(users.fullName));
  }

  /** Pending paid registrations across all events, grouped by event. */
  async paymentQueue() {
    const rows = await this.db
      .select({
        id: eventRegistrations.id,
        transactionId: eventRegistrations.transactionId,
        senderAccount: eventRegistrations.senderAccount,
        provider: eventPaymentAccounts.provider,
        paidTo: eventPaymentAccounts.accountNumber,
        submittedAt: eventRegistrations.updatedAt,
        user: { id: users.id, fullName: users.fullName, username: users.username },
        event: { id: events.id, title: events.title, fee: events.fee, startsAt: events.startsAt },
      })
      .from(eventRegistrations)
      .innerJoin(events, eq(events.id, eventRegistrations.eventId))
      .innerJoin(users, eq(users.id, eventRegistrations.userId))
      .leftJoin(eventPaymentAccounts, eq(eventPaymentAccounts.id, eventRegistrations.paymentAccountId))
      .where(and(eq(eventRegistrations.status, 'pending'), isNotNull(events.fee)))
      .orderBy(asc(events.startsAt), asc(eventRegistrations.updatedAt));

    const groups = new Map<number, { event: (typeof rows)[number]['event']; registrations: unknown[] }>();
    for (const { event, ...registration } of rows) {
      const group = groups.get(event.id) ?? { event, registrations: [] };
      group.registrations.push(registration);
      groups.set(event.id, group);
    }
    return [...groups.values()];
  }

  async confirm(actor: AuthUser, registrationId: number) {
    return this.decide(actor, registrationId, 'confirmed', null);
  }

  async reject(actor: AuthUser, registrationId: number, reason: string) {
    return this.decide(actor, registrationId, 'rejected', reason);
  }

  async setAttended(registrationId: number, attended: boolean) {
    const [row] = await this.db
      .update(eventRegistrations)
      .set({ attended })
      .where(and(eq(eventRegistrations.id, registrationId), eq(eventRegistrations.status, 'confirmed')))
      .returning({ id: eventRegistrations.id, attended: eventRegistrations.attended });
    if (!row) throw new NotFoundException('No confirmed registration with that id');
    return row;
  }

  /** The registrant list as CSV (Excel-friendly: UTF-8 with BOM). */
  async csv(eventId: number) {
    const rows = await this.registrants(eventId);
    const header = [
      'Name', 'Username', 'Email', 'Session', 'Department', 'Status',
      'Paid via', 'Paid to', 'Transaction ID', 'Sender', 'Attended', 'Registered at',
    ];
    const lines = rows.map((r) => [
      r.user.fullName, r.user.username, r.user.email, r.user.session ?? '', r.user.department ?? '',
      r.status, r.provider ?? '', r.paidTo ?? '', r.transactionId ?? '', r.senderAccount ?? '',
      r.attended ? 'yes' : 'no', r.registeredAt.toISOString(),
    ]);
    return '﻿' + [header, ...lines].map((line) => line.map(csvCell).join(',')).join('\r\n');
  }

  // ---------- Helpers ----------

  private async decide(
    actor: AuthUser,
    registrationId: number,
    status: 'confirmed' | 'rejected',
    reason: string | null,
  ) {
    return this.db.transaction(async (tx) => {
      // Conditional update: only a pending registration can be decided, exactly once.
      const [registration] = await tx
        .update(eventRegistrations)
        .set({ status, rejectionReason: reason })
        .where(and(eq(eventRegistrations.id, registrationId), eq(eventRegistrations.status, 'pending')))
        .returning();
      if (!registration) throw new ConflictException('This payment is no longer pending');

      const [event] = await tx
        .select({ id: events.id, title: events.title })
        .from(events)
        .where(eq(events.id, registration.eventId));
      await this.audit.record(tx, {
        actorId: actor.id,
        action: status === 'confirmed' ? 'payment.confirm' : 'payment.reject',
        targetType: 'event_registration',
        targetId: registration.id,
        summary:
          status === 'confirmed'
            ? `Confirmed payment for "${event!.title}" (registration ${registration.id})`
            : `Rejected payment for "${event!.title}" (registration ${registration.id}): ${reason}`,
        before: { status: 'pending' },
        after: { status, reason },
      });
      await this.notifications.notifyUsers(tx, [registration.userId], {
        type: status === 'confirmed' ? 'registration.confirmed' : 'registration.rejected',
        title: status === 'confirmed' ? 'Registration confirmed' : 'Payment not accepted',
        body:
          status === 'confirmed'
            ? `Your seat for "${event!.title}" is confirmed.`
            : `"${event!.title}": ${reason} You can correct the details and submit again.`,
        link: `/events/${event!.id}`,
      });
      return { id: registration.id, status };
    });
  }

  private async ensureEvent(eventId: number) {
    const [event] = await this.db.select({ id: events.id }).from(events).where(eq(events.id, eventId));
    if (!event) throw new NotFoundException('Event not found');
  }
}

/** Quote a CSV cell, and stop spreadsheet formula injection (cells starting with = + - @). */
function csvCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
