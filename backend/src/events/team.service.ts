import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, ilike, ne, or, sql } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import {
  departments,
  eventConveners,
  eventRegistrations,
  events,
  eventSegments,
  eventVolunteers,
  users,
} from '../db/schema.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { AuthUser } from '../users/user.types.js';
import type { SegmentInput, VolunteerDecision } from './events.schemas.js';
import { EventsService } from './events.service.js';

/** What a viewer may do on an event's team, worked out once per request. */
export type TeamRole = {
  moderator: boolean; // runs events: everything
  convener: boolean; // leads this event: money, sports fixtures, check-in
  onTeam: boolean; // accepted volunteer in any segment: may check people in
  headOf: number | null; // segment id the viewer heads: may record that segment's spending
};

const memberColumns = {
  id: users.id,
  fullName: users.fullName,
  username: users.username,
  photoUrl: users.photoUrl,
  session: users.session,
  department: departments.name,
};

/**
 * The organising team of an event and door check-in.
 * - Moderators pick one or more conveners (lead the whole event), create segments, set each segment's budget share, accept or reject volunteers,
 *   add members directly and pick one head per segment.
 * - Members volunteer for one segment of a published event that has not ended; they can
 *   withdraw. Staff accounts can't volunteer (they are operators, not members).
 * - Accepted team members and conveners can check confirmed registrants in at the door.
 * - Everyone put on the team (convener, leader, member) gets a notification.
 */
@Injectable()
export class TeamService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly eventsService: EventsService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------- Reading ----------

  /**
   * Segments with their accepted members, for everyone. Moderators also get the pending
   * and rejected volunteers; a signed-in member gets their own volunteer row.
   */
  async team(eventId: number, viewer: AuthUser | null) {
    const segments = await this.db
      .select({
        id: eventSegments.id,
        name: eventSegments.name,
        description: eventSegments.description,
        budget: eventSegments.budget,
      })
      .from(eventSegments)
      .where(eq(eventSegments.eventId, eventId))
      .orderBy(asc(eventSegments.id));

    const moderator = viewer?.role === 'moderator';
    const rows = await this.db
      .select({
        id: eventVolunteers.id,
        segmentId: eventVolunteers.segmentId,
        status: eventVolunteers.status,
        isHead: eventVolunteers.isHead,
        note: eventVolunteers.note,
        user: memberColumns,
      })
      .from(eventVolunteers)
      .innerJoin(users, eq(users.id, eventVolunteers.userId))
      .leftJoin(departments, eq(departments.id, users.departmentId))
      .where(
        and(
          eq(eventVolunteers.eventId, eventId),
          moderator ? undefined : eq(eventVolunteers.status, 'approved'),
        ),
      )
      .orderBy(sql`${eventVolunteers.isHead} desc`, asc(users.fullName));

    const conveners = await this.db
      .select({ id: eventConveners.id, user: memberColumns })
      .from(eventConveners)
      .innerJoin(users, eq(users.id, eventConveners.userId))
      .leftJoin(departments, eq(departments.id, users.departmentId))
      .where(eq(eventConveners.eventId, eventId))
      .orderBy(asc(eventConveners.id));
    const iAmConvener = !!viewer && conveners.some((c) => c.user.id === viewer.id);

    const mine = viewer
      ? await this.db
          .select({
            id: eventVolunteers.id,
            segmentId: eventVolunteers.segmentId,
            status: eventVolunteers.status,
            isHead: eventVolunteers.isHead,
          })
          .from(eventVolunteers)
          .where(and(eq(eventVolunteers.eventId, eventId), eq(eventVolunteers.userId, viewer.id)))
          .then((r) => r[0] ?? null)
      : null;

    const organiser = moderator || viewer?.role === 'admin' || iAmConvener;
    return {
      conveners,
      iAmConvener,
      segments: segments.map((s) => ({
        ...s,
        // The budget share is for the organisers only.
        budget: organiser || mine?.segmentId === s.id ? s.budget : null,
        members: rows
          .filter((r) => r.segmentId === s.id)
          .map(({ note, ...r }) => (moderator ? { ...r, note } : r)),
      })),
      myVolunteer: mine,
    };
  }

  /** The viewer's powers on this event's team. */
  async roleOf(eventId: number, viewer: AuthUser | null): Promise<TeamRole> {
    const none = { moderator: false, convener: false, onTeam: false, headOf: null };
    if (!viewer) return none;
    if (viewer.role === 'moderator') return { ...none, moderator: true, onTeam: true };
    if (viewer.role !== 'member') return none;
    const [convener] = await this.db
      .select({ id: eventConveners.id })
      .from(eventConveners)
      .where(and(eq(eventConveners.eventId, eventId), eq(eventConveners.userId, viewer.id)));
    if (convener) return { ...none, convener: true, onTeam: true };
    const [row] = await this.db
      .select({ segmentId: eventVolunteers.segmentId, isHead: eventVolunteers.isHead })
      .from(eventVolunteers)
      .where(
        and(
          eq(eventVolunteers.eventId, eventId),
          eq(eventVolunteers.userId, viewer.id),
          eq(eventVolunteers.status, 'approved'),
        ),
      );
    return { ...none, onTeam: !!row, headOf: row?.isHead ? row.segmentId : null };
  }

  // ---------- Conveners (moderators) ----------

  async addConvener(actor: AuthUser, eventId: number, userId: number) {
    return this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      const member = await this.activeMember(tx, userId);
      const [inSegment] = await tx
        .select({ segment: eventSegments.name })
        .from(eventVolunteers)
        .innerJoin(eventSegments, eq(eventSegments.id, eventVolunteers.segmentId))
        .where(and(eq(eventVolunteers.eventId, eventId), eq(eventVolunteers.userId, userId)));
      if (inSegment) {
        throw new ConflictException(`${member.fullName} is in ${inSegment.segment}. Remove them there first.`);
      }
      const [row] = await tx
        .insert(eventConveners)
        .values({ eventId, userId })
        .onConflictDoNothing()
        .returning();
      if (!row) throw new ConflictException(`${member.fullName} is already a convener`);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'team.convener_add',
        targetType: 'event',
        targetId: eventId,
        summary: `Made ${member.fullName} a convener of "${event.title}"`,
        after: row,
      });
      await this.notifications.notifyUsers(tx, [userId], {
        type: 'team.decision',
        title: 'You’re a convener',
        body: `You were made a convener of "${event.title}". You can now manage its money${
          event.type === 'sports' ? ', teams and match schedule' : ''
        }.`,
        link: `/events/${eventId}`,
      });
      return row;
    });
  }

  async removeConvener(actor: AuthUser, eventId: number, convenerId: number) {
    await this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      const [row] = await tx
        .delete(eventConveners)
        .where(and(eq(eventConveners.id, convenerId), eq(eventConveners.eventId, eventId)))
        .returning();
      if (!row) throw new NotFoundException('Convener not found');
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'team.convener_remove',
        targetType: 'event',
        targetId: eventId,
        summary: `Removed a convener from "${event.title}"`,
        before: row,
      });
    });
  }

  // ---------- Segments (moderators) ----------

  async addSegment(actor: AuthUser, eventId: number, input: SegmentInput) {
    return this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      const [segment] = await tx
        .insert(eventSegments)
        .values({ eventId, ...input })
        .returning()
        .catch(duplicateName);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'team.segment_add',
        targetType: 'event',
        targetId: eventId,
        summary: `Added segment "${input.name}" to "${event.title}"`,
        after: segment,
      });
      return segment!;
    });
  }

  async updateSegment(actor: AuthUser, eventId: number, segmentId: number, input: SegmentInput) {
    return this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      const before = await this.segment(tx, eventId, segmentId);
      const [segment] = await tx
        .update(eventSegments)
        .set(input)
        .where(eq(eventSegments.id, segmentId))
        .returning()
        .catch(duplicateName);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'team.segment_edit',
        targetType: 'event',
        targetId: eventId,
        summary: `Edited segment "${segment!.name}" of "${event.title}"`,
        before,
        after: segment,
      });
      return segment!;
    });
  }

  /** Removes the segment and its volunteers; its spending lines stay, without a segment. */
  async removeSegment(actor: AuthUser, eventId: number, segmentId: number) {
    await this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      const segment = await this.segment(tx, eventId, segmentId);
      await tx.delete(eventSegments).where(eq(eventSegments.id, segmentId));
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'team.segment_remove',
        targetType: 'event',
        targetId: eventId,
        summary: `Removed segment "${segment.name}" from "${event.title}"`,
        before: segment,
      });
    });
  }

  // ---------- Volunteering (members) ----------

  async volunteer(user: AuthUser, eventId: number, segmentId: number, note: string | null) {
    if (user.role !== 'member') throw new ForbiddenException('Staff accounts can’t volunteer');
    return this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      if (event.status !== 'published' || event.endsAt <= new Date()) {
        throw new ConflictException('This event is not taking volunteers');
      }
      const segment = await this.segment(tx, eventId, segmentId);
      if (await this.isConvener(tx, eventId, user.id)) {
        throw new ConflictException('You are already a convener of this event');
      }
      const [existing] = await tx
        .select()
        .from(eventVolunteers)
        .where(and(eq(eventVolunteers.eventId, eventId), eq(eventVolunteers.userId, user.id)));
      if (existing && existing.status !== 'rejected') {
        throw new ConflictException('You already volunteered for this event');
      }
      // A rejected volunteer may offer again (for any segment).
      if (existing) await tx.delete(eventVolunteers).where(eq(eventVolunteers.id, existing.id));
      const [row] = await tx
        .insert(eventVolunteers)
        .values({ eventId, segmentId, userId: user.id, note })
        .returning({ id: eventVolunteers.id, status: eventVolunteers.status });
      await this.notifications.notifyUsers(tx, [event.createdBy], {
        type: 'team.volunteered',
        title: 'New volunteer',
        body: `${user.fullName} wants to help with ${segment.name} at "${event.title}".`,
        link: `/events/${eventId}/team`,
      });
      return row!;
    });
  }

  async withdraw(user: AuthUser, eventId: number) {
    const [row] = await this.db
      .delete(eventVolunteers)
      .where(and(eq(eventVolunteers.eventId, eventId), eq(eventVolunteers.userId, user.id)))
      .returning({ id: eventVolunteers.id });
    if (!row) throw new NotFoundException('You have not volunteered for this event');
  }

  // ---------- Managing volunteers (moderators) ----------

  /** Accept, reject, move to another segment, or make head (one head per segment). */
  async decide(actor: AuthUser, eventId: number, volunteerId: number, input: VolunteerDecision) {
    return this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      const [volunteer] = await tx
        .select({ row: eventVolunteers, name: users.fullName })
        .from(eventVolunteers)
        .innerJoin(users, eq(users.id, eventVolunteers.userId))
        .where(and(eq(eventVolunteers.id, volunteerId), eq(eventVolunteers.eventId, eventId)));
      if (!volunteer) throw new NotFoundException('Volunteer not found');
      const before = volunteer.row;

      const segmentId = input.segmentId ?? before.segmentId;
      const segment = await this.segment(tx, eventId, segmentId);
      const status = input.status ?? before.status;
      const isHead = status === 'approved' && (input.isHead ?? (before.isHead && segmentId === before.segmentId));
      if (isHead) {
        await tx
          .update(eventVolunteers)
          .set({ isHead: false })
          .where(and(eq(eventVolunteers.segmentId, segmentId), ne(eventVolunteers.id, volunteerId)));
      }
      const [after] = await tx
        .update(eventVolunteers)
        .set({ status, segmentId, isHead })
        .where(eq(eventVolunteers.id, volunteerId))
        .returning();

      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'team.volunteer',
        targetType: 'event',
        targetId: eventId,
        summary: `${volunteer.name}: ${status}${isHead ? ', head' : ''} in ${segment.name} ("${event.title}")`,
        before,
        after,
      });
      if (isHead && !before.isHead && status === before.status) {
        await this.notifications.notifyUsers(tx, [before.userId], {
          type: 'team.decision',
          title: 'You’re a segment leader',
          body: `You now lead ${segment.name} for "${event.title}". You can record its expenses.`,
          link: `/events/${eventId}`,
        });
      }
      if (status !== before.status && status !== 'pending') {
        await this.notifications.notifyUsers(tx, [before.userId], {
          type: 'team.decision',
          title: status === 'approved' ? 'You’re on the team' : 'Volunteer offer not accepted',
          body:
            status === 'approved'
              ? `You’re ${isHead ? 'the leader of' : 'in'} ${segment.name} for "${event.title}".`
              : `The organisers of "${event.title}" did not accept your offer this time.`,
          link: `/events/${eventId}`,
        });
      }
      return after!;
    });
  }

  /** A moderator puts a member straight onto the team (accepted). */
  /** A moderator puts a member straight onto a segment (accepted), as leader or general member. */
  async addMember(actor: AuthUser, eventId: number, segmentId: number, userId: number, isHead = false) {
    return this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      const segment = await this.segment(tx, eventId, segmentId);
      const member = await this.activeMember(tx, userId);
      if (await this.isConvener(tx, eventId, userId)) {
        throw new ConflictException(`${member.fullName} is a convener of this event`);
      }
      if (isHead) {
        await tx.update(eventVolunteers).set({ isHead: false }).where(eq(eventVolunteers.segmentId, segmentId));
      }
      const [row] = await tx
        .insert(eventVolunteers)
        .values({ eventId, segmentId, userId, status: 'approved', isHead })
        .onConflictDoUpdate({
          target: [eventVolunteers.eventId, eventVolunteers.userId],
          set: { segmentId, status: 'approved', isHead },
        })
        .returning();
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'team.volunteer',
        targetType: 'event',
        targetId: eventId,
        summary: `Added ${member.fullName} to ${segment.name}${isHead ? ' as leader' : ''} ("${event.title}")`,
        after: row,
      });
      await this.notifications.notifyUsers(tx, [userId], {
        type: 'team.decision',
        title: isHead ? 'You’re a segment leader' : 'You’re on the team',
        body: isHead
          ? `You lead ${segment.name} for "${event.title}". You can record its expenses.`
          : `You were added to ${segment.name} for "${event.title}".`,
        link: `/events/${eventId}`,
      });
      return row!;
    });
  }

  async removeVolunteer(actor: AuthUser, eventId: number, volunteerId: number) {
    await this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      const [row] = await tx
        .delete(eventVolunteers)
        .where(and(eq(eventVolunteers.id, volunteerId), eq(eventVolunteers.eventId, eventId)))
        .returning();
      if (!row) throw new NotFoundException('Volunteer not found');
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'team.volunteer_remove',
        targetType: 'event',
        targetId: eventId,
        summary: `Removed a volunteer from "${event.title}"`,
        before: row,
      });
    });
  }

  // ---------- Check-in (moderators and accepted team members) ----------

  /** Confirmed registrants with their check-in state. No contact details. */
  async checkinList(viewer: AuthUser, eventId: number, search?: string) {
    await this.assertOnTeam(eventId, viewer);
    const conditions = [eq(eventRegistrations.eventId, eventId), eq(eventRegistrations.status, 'confirmed')];
    if (search) {
      const like = `%${search.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
      conditions.push(or(ilike(users.fullName, like), ilike(users.username, like))!);
    }
    const [event] = await this.db
      .select({ id: events.id, title: events.title, startsAt: events.startsAt, endsAt: events.endsAt })
      .from(events)
      .where(eq(events.id, eventId));
    const people = await this.db
      .select({
        id: eventRegistrations.id,
        attended: eventRegistrations.attended,
        user: {
          fullName: users.fullName,
          username: users.username,
          photoUrl: users.photoUrl,
          session: users.session,
          department: departments.name,
        },
      })
      .from(eventRegistrations)
      .innerJoin(users, eq(users.id, eventRegistrations.userId))
      .leftJoin(departments, eq(departments.id, users.departmentId))
      .where(and(...conditions))
      .orderBy(asc(users.fullName));
    return { event: event!, people };
  }

  async checkin(viewer: AuthUser, eventId: number, registrationId: number, attended: boolean) {
    await this.assertOnTeam(eventId, viewer);
    const [row] = await this.db
      .update(eventRegistrations)
      .set({ attended })
      .where(
        and(
          eq(eventRegistrations.id, registrationId),
          eq(eventRegistrations.eventId, eventId),
          eq(eventRegistrations.status, 'confirmed'),
        ),
      )
      .returning({ id: eventRegistrations.id, attended: eventRegistrations.attended });
    if (!row) throw new NotFoundException('No confirmed registration with that id');
    return row;
  }

  // ---------- Helpers ----------

  private async assertOnTeam(eventId: number, viewer: AuthUser) {
    const [event] = await this.db.select({ id: events.id }).from(events).where(eq(events.id, eventId));
    if (!event) throw new NotFoundException('Event not found');
    if (!(await this.roleOf(eventId, viewer)).onTeam) {
      throw new ForbiddenException('Only the organising team can check people in');
    }
  }

  private async isConvener(tx: Pick<Database, 'select'>, eventId: number, userId: number) {
    const [row] = await tx
      .select({ id: eventConveners.id })
      .from(eventConveners)
      .where(and(eq(eventConveners.eventId, eventId), eq(eventConveners.userId, userId)));
    return !!row;
  }

  private async activeMember(tx: Pick<Database, 'select'>, userId: number) {
    const [member] = await tx
      .select({ id: users.id, fullName: users.fullName })
      .from(users)
      .where(and(eq(users.id, userId), eq(users.role, 'member'), eq(users.status, 'active')));
    if (!member) throw new BadRequestException(['userId: Pick an active member']);
    return member;
  }

  private async segment(tx: Pick<Database, 'select'>, eventId: number, segmentId: number) {
    const [segment] = await tx
      .select()
      .from(eventSegments)
      .where(and(eq(eventSegments.id, segmentId), eq(eventSegments.eventId, eventId)));
    if (!segment) throw new NotFoundException('Segment not found');
    return segment;
  }
}

/** Postgres unique violation on the segment name → a field error. */
function duplicateName(error: unknown): never {
  const code = (error as { cause?: { code?: string } }).cause?.code ?? (error as { code?: string }).code;
  if (code === '23505') throw new ConflictException('A segment with that name already exists');
  throw error;
}
