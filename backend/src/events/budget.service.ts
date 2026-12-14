import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, eq } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import { eventBudgetItems, eventRegistrations, events, eventSegments, users } from '../db/schema.js';
import type { AuthUser } from '../users/user.types.js';
import type { BudgetItemInput } from './events.schemas.js';
import { EventsService } from './events.service.js';
import { TeamService, type TeamRole } from './team.service.js';

type Line = { type: 'income' | 'expense'; planned: boolean; amount: number };

/** Income, expense and balance of some lines. */
export function totals(lines: Line[]) {
  const sum = (type: Line['type']) =>
    lines.filter((l) => l.type === type).reduce((total, l) => total + l.amount, 0);
  const income = sum('income');
  const expense = sum('expense');
  return { income, expense, balance: income - expense };
}

/** Planned vs actual per category (matched by name, case ignored), plan order first. */
export function byCategory(lines: (Line & { category: string })[]) {
  const rows = new Map<string, { type: Line['type']; category: string; planned: number; actual: number }>();
  for (const line of [...lines].sort((a, b) => Number(b.planned) - Number(a.planned))) {
    const key = `${line.type}:${line.category.trim().toLowerCase()}`;
    const row = rows.get(key) ?? { type: line.type, category: line.category, planned: 0, actual: 0 };
    if (line.planned) row.planned += line.amount;
    else row.actual += line.amount;
    rows.set(key, row);
  }
  return [...rows.values()];
}

/** Name of the automatic income line: confirmed registrations x fee. */
export const REGISTRATION_FEES = 'Registration fees';

/**
 * Budget of one event: a plan made beforehand (planned lines), what actually came in and went
 * out (actual lines), and each segment's share of the spending.
 * - Registration fees (confirmed registrations x fee) count as income automatically.
 * - Moderators and the event's conveners keep all of it (only they add income); admins read it.
 * - A segment leader sees and records only their own segment's actual expenses.
 * Every change is audit-logged.
 */
@Injectable()
export class BudgetService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly eventsService: EventsService,
    private readonly team: TeamService,
    private readonly audit: AuditService,
  ) {}

  async get(viewer: AuthUser, eventId: number) {
    const [event] = await this.db
      .select({ id: events.id, title: events.title, startsAt: events.startsAt, fee: events.fee })
      .from(events)
      .where(eq(events.id, eventId));
    if (!event) throw new NotFoundException('Event not found');
    const role = await this.access(viewer, eventId);

    const [items, segments, [confirmed]] = await Promise.all([
      this.db
        .select({
          id: eventBudgetItems.id,
          type: eventBudgetItems.type,
          planned: eventBudgetItems.planned,
          segmentId: eventBudgetItems.segmentId,
          category: eventBudgetItems.category,
          amount: eventBudgetItems.amount,
          note: eventBudgetItems.note,
          addedBy: users.fullName,
          createdAt: eventBudgetItems.createdAt,
        })
        .from(eventBudgetItems)
        .innerJoin(users, eq(users.id, eventBudgetItems.createdBy))
        .where(eq(eventBudgetItems.eventId, eventId))
        .orderBy(asc(eventBudgetItems.type), asc(eventBudgetItems.id)),
      this.db
        .select({ id: eventSegments.id, name: eventSegments.name, budget: eventSegments.budget })
        .from(eventSegments)
        .where(eq(eventSegments.eventId, eventId))
        .orderBy(asc(eventSegments.id)),
      this.db
        .select({ n: count() })
        .from(eventRegistrations)
        .where(and(eq(eventRegistrations.eventId, eventId), eq(eventRegistrations.status, 'confirmed'))),
    ]);
    const registrations = {
      count: confirmed?.n ?? 0,
      fee: event.fee ?? 0,
      amount: (confirmed?.n ?? 0) * (event.fee ?? 0),
    };

    const segmentRows = segments.map((s) => ({
      ...s,
      spent: items
        .filter((i) => i.segmentId === s.id && !i.planned && i.type === 'expense')
        .reduce((total, i) => total + i.amount, 0),
    }));

    // A segment head sees only their segment.
    if (role.headOf !== null && !this.isStaff(viewer)) {
      return {
        event,
        access: 'segment' as const,
        headOf: role.headOf,
        items: items.filter((i) => i.segmentId === role.headOf),
        segments: segmentRows.filter((s) => s.id === role.headOf),
        plan: null,
        actual: null,
        registrations: null,
        categories: [],
      };
    }

    const fees = registrations.amount
      ? [{ type: 'income' as const, planned: false, category: REGISTRATION_FEES, amount: registrations.amount }]
      : [];
    const plannedLines = items.filter((i) => i.planned);
    const actualLines = [...items.filter((i) => !i.planned), ...fees];
    return {
      event,
      access: role.moderator || role.convener ? ('all' as const) : ('read' as const),
      headOf: null,
      items,
      segments: segmentRows,
      plan: totals(plannedLines),
      actual: totals(actualLines),
      registrations,
      categories: byCategory([...items, ...fees]),
    };
  }

  async add(actor: AuthUser, eventId: number, input: BudgetItemInput) {
    const role = await this.access(actor, eventId);
    if (!role.moderator && !role.convener) {
      // A segment leader records actual expenses of their own segment only.
      if (role.headOf === null || input.planned || input.type !== 'expense' || input.segmentId !== role.headOf) {
        throw new ForbiddenException('You can only record your segment’s spending');
      }
    }
    return this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      if (input.segmentId) {
        const [segment] = await tx
          .select({ id: eventSegments.id })
          .from(eventSegments)
          .where(and(eq(eventSegments.id, input.segmentId), eq(eventSegments.eventId, eventId)));
        if (!segment) throw new BadRequestException(['segmentId: Pick a segment of this event']);
      }
      const [item] = await tx
        .insert(eventBudgetItems)
        .values({ eventId, ...input, createdBy: actor.id })
        .returning();
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'budget.add',
        targetType: 'event',
        targetId: eventId,
        summary: `Added ${input.planned ? 'planned ' : ''}${input.type} "${input.category}" ৳${input.amount} to "${event.title}"`,
        after: item,
      });
      return item;
    });
  }

  async remove(actor: AuthUser, eventId: number, itemId: number) {
    const role = await this.access(actor, eventId);
    return this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      const [found] = await tx
        .select()
        .from(eventBudgetItems)
        .where(and(eq(eventBudgetItems.id, itemId), eq(eventBudgetItems.eventId, eventId)));
      if (!found) throw new NotFoundException('Budget line not found');
      if (!role.moderator && !role.convener && (role.headOf === null || found.segmentId !== role.headOf)) {
        throw new ForbiddenException('You can only remove your segment’s lines');
      }
      await tx.delete(eventBudgetItems).where(eq(eventBudgetItems.id, itemId));
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'budget.remove',
        targetType: 'event',
        targetId: eventId,
        summary: `Removed ${found.planned ? 'planned ' : ''}${found.type} "${found.category}" ৳${found.amount} from "${event.title}"`,
        before: found,
      });
    });
  }

  private isStaff(user: AuthUser) {
    return user.role === 'moderator' || user.role === 'admin';
  }

  /** Staff, a convener, or a segment leader of this event; anyone else is refused. */
  private async access(viewer: AuthUser, eventId: number): Promise<TeamRole> {
    const role = await this.team.roleOf(eventId, viewer);
    if (!this.isStaff(viewer) && !role.convener && role.headOf === null) {
      throw new ForbiddenException('Only the organisers can see this budget');
    }
    return role;
  }
}
