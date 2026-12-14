import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import {
  eventConveners,
  eventMatches,
  eventRegistrations,
  events,
  eventSportPlayers,
  eventSportTeams,
  eventTeamApplications,
  users,
} from '../db/schema.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { AuthUser } from '../users/user.types.js';
import type {
  ApplicationDecision,
  MatchInput,
  PlayerInput,
  TeamApplicationInput,
} from './events.schemas.js';
import { EventsService } from './events.service.js';
import { TeamService } from './team.service.js';

type Db = Pick<Database, 'select'>;

/**
 * Round-robin pairings (circle method): every team meets every other once.
 * Returns one list of [home, away] pairs per round. An odd count gets a rest ("bye") each round.
 */
export function roundRobin<T>(teams: T[]): [T, T][][] {
  const list: (T | null)[] = teams.length % 2 ? [...teams, null] : [...teams];
  const rounds: [T, T][][] = [];
  for (let r = 0; r < list.length - 1; r++) {
    const pairs: [T, T][] = [];
    for (let i = 0; i < list.length / 2; i++) {
      const a = list[i]!;
      const b = list[list.length - 1 - i]!;
      if (a !== null && b !== null) pairs.push(r % 2 ? [b, a] : [a, b]);
    }
    rounds.push(pairs);
    // Keep the first team fixed, rotate the rest by one.
    list.splice(1, 0, list.pop()!);
  }
  return rounds;
}

/**
 * Teams and match schedule of a sports event. Kept simple on purpose:
 * - A confirmed registrant applies with a team while registration is open; a convener (or
 *   moderator) approves it, which creates the team with the applicant as captain.
 * - Conveners and moderators can also create, rename and remove teams themselves.
 * - Only conveners put players into teams (confirmed registrants or typed names).
 * - The schedule (matches) can be made only once registration has closed, so the teams are final.
 * - Everyone who can see the event sees the teams and the schedule.
 */
@Injectable()
export class SportsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly team: TeamService,
    private readonly eventsService: EventsService,
    private readonly notifications: NotificationsService,
  ) {}

  async get(eventId: number, viewer: AuthUser | null) {
    const event = await this.event(eventId);
    const staff = viewer?.role === 'moderator' || viewer?.role === 'admin';
    if (!staff && !['published', 'cancelled'].includes(event.status)) {
      throw new NotFoundException('Event not found');
    }
    const role = await this.team.roleOf(eventId, viewer);
    const canEdit = role.moderator || role.convener;
    const window = await this.eventsService.window(this.db, event);

    const [teams, players, matches] = await Promise.all([
      this.db
        .select({
          id: eventSportTeams.id,
          name: eventSportTeams.name,
          captainId: eventSportTeams.captainId,
          captain: users.fullName,
        })
        .from(eventSportTeams)
        .leftJoin(users, eq(users.id, eventSportTeams.captainId))
        .where(eq(eventSportTeams.eventId, eventId))
        .orderBy(asc(eventSportTeams.id)),
      this.db
        .select({
          id: eventSportPlayers.id,
          teamId: eventSportPlayers.teamId,
          userId: eventSportPlayers.userId,
          name: eventSportPlayers.name,
          username: users.username,
          photoUrl: users.photoUrl,
        })
        .from(eventSportPlayers)
        .leftJoin(users, eq(users.id, eventSportPlayers.userId))
        .where(eq(eventSportPlayers.eventId, eventId))
        .orderBy(asc(eventSportPlayers.name)),
      this.db
        .select()
        .from(eventMatches)
        .where(eq(eventMatches.eventId, eventId))
        .orderBy(sql`${eventMatches.startsAt} asc nulls last`, asc(eventMatches.id)),
    ]);

    const myApplication =
      viewer?.role === 'member'
        ? await this.db
            .select({
              id: eventTeamApplications.id,
              teamName: eventTeamApplications.teamName,
              status: eventTeamApplications.status,
              reason: eventTeamApplications.reason,
            })
            .from(eventTeamApplications)
            .where(and(eq(eventTeamApplications.eventId, eventId), eq(eventTeamApplications.userId, viewer.id)))
            .then((r) => r[0] ?? null)
        : null;
    const confirmed = viewer?.role === 'member' && (await this.isConfirmed(this.db, eventId, viewer.id));

    return {
      canEdit,
      canAddPlayers: role.convener,
      registrationOpen: window.open,
      // The schedule is made once registration has closed and the teams are final.
      scheduleOpen: !window.open,
      teams: teams.map((t) => ({ ...t, players: players.filter((p) => p.teamId === t.id) })),
      matches: matches.map(({ eventId: _e, createdAt: _c, ...m }) => m),
      // Confirmed registrants not yet in a team, for the "add player" picker.
      unassigned: role.convener ? await this.unassigned(this.db, eventId) : [],
      applications: canEdit ? await this.applications(eventId) : [],
      myApplication,
      canApply:
        confirmed && window.open && !role.convener && (!myApplication || myApplication.status === 'rejected'),
    };
  }

  // ---------- Team applications ----------

  /** A confirmed registrant asks to enter a team. Allowed while registration is open. */
  async apply(user: AuthUser, eventId: number, input: TeamApplicationInput) {
    if (user.role !== 'member') throw new ForbiddenException('Only members can apply with a team');
    return this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      if (event.type !== 'sports') throw new ConflictException('Teams are for sports events');
      if (!(await this.eventsService.window(tx, event)).open) {
        throw new ConflictException('Registration is closed, so no new teams can join');
      }
      if (!(await this.isConfirmed(tx, eventId, user.id))) {
        throw new ConflictException('Register for the event first (and have your payment confirmed)');
      }
      await this.assertNameFree(tx, eventId, input.teamName);
      const [existing] = await tx
        .select()
        .from(eventTeamApplications)
        .where(and(eq(eventTeamApplications.eventId, eventId), eq(eventTeamApplications.userId, user.id)));
      if (existing && existing.status !== 'rejected') {
        throw new ConflictException('You already applied with a team');
      }
      if (existing) await tx.delete(eventTeamApplications).where(eq(eventTeamApplications.id, existing.id));
      const [row] = await tx
        .insert(eventTeamApplications)
        .values({ eventId, userId: user.id, teamName: input.teamName, note: input.note })
        .returning();
      const conveners = await tx
        .select({ userId: eventConveners.userId })
        .from(eventConveners)
        .where(eq(eventConveners.eventId, eventId));
      await this.notifications.notifyUsers(
        tx,
        conveners.length ? conveners.map((c) => c.userId) : [event.createdBy],
        {
          type: 'team.application',
          title: 'New team application',
          body: `${user.fullName} wants to enter "${input.teamName}" in "${event.title}".`,
          link: `/events/${eventId}/sports`,
        },
      );
      return row!;
    });
  }

  async withdrawApplication(user: AuthUser, eventId: number) {
    const [row] = await this.db
      .delete(eventTeamApplications)
      .where(
        and(
          eq(eventTeamApplications.eventId, eventId),
          eq(eventTeamApplications.userId, user.id),
          eq(eventTeamApplications.status, 'pending'),
        ),
      )
      .returning({ id: eventTeamApplications.id });
    if (!row) throw new NotFoundException('No waiting application to withdraw');
  }

  /** Approve = the team is created with the applicant as captain (and first player). */
  async decide(actor: AuthUser, eventId: number, applicationId: number, input: ApplicationDecision) {
    await this.assertCanEdit(actor, eventId);
    return this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      const [app] = await tx
        .select({ row: eventTeamApplications, fullName: users.fullName })
        .from(eventTeamApplications)
        .innerJoin(users, eq(users.id, eventTeamApplications.userId))
        .where(and(eq(eventTeamApplications.id, applicationId), eq(eventTeamApplications.eventId, eventId)));
      if (!app) throw new NotFoundException('Application not found');
      if (app.row.status !== 'pending') throw new ConflictException('This application was already answered');

      let teamId: number | null = null;
      if (input.approve) {
        await this.assertNameFree(tx, eventId, app.row.teamName);
        const [team] = await tx
          .insert(eventSportTeams)
          .values({ eventId, name: app.row.teamName, captainId: app.row.userId })
          .returning({ id: eventSportTeams.id });
        teamId = team!.id;
        // The captain plays in their own team, unless a convener already put them elsewhere.
        await tx
          .insert(eventSportPlayers)
          .values({ eventId, teamId, userId: app.row.userId, name: app.fullName })
          .onConflictDoNothing();
      }
      await tx
        .update(eventTeamApplications)
        .set({ status: input.approve ? 'approved' : 'rejected', reason: input.approve ? null : input.reason, teamId })
        .where(eq(eventTeamApplications.id, applicationId));
      await this.notifications.notifyUsers(tx, [app.row.userId], {
        type: 'team.application',
        title: input.approve ? 'Your team is in' : 'Team application declined',
        body: input.approve
          ? `"${app.row.teamName}" is in "${event.title}". The conveners will add your players.`
          : `"${app.row.teamName}" was not accepted for "${event.title}"${input.reason ? `: ${input.reason}` : '.'}`,
        link: `/events/${eventId}`,
      });
      return { status: input.approve ? 'approved' : 'rejected', teamId };
    });
  }

  // ---------- Teams ----------

  /** Adds "Team 1".."Team N" until the event has `count` teams (never removes any). */
  async setupTeams(actor: AuthUser, eventId: number, count: number) {
    await this.assertCanEdit(actor, eventId);
    const existing = await this.teamNames(eventId);
    const toAdd: string[] = [];
    for (let n = 1; existing.length + toAdd.length < count; n++) {
      const name = `Team ${n}`;
      if (!existing.includes(name.toLowerCase())) toAdd.push(name);
    }
    if (toAdd.length) {
      await this.db.insert(eventSportTeams).values(toAdd.map((name) => ({ eventId, name })));
    }
    return { added: toAdd.length };
  }

  async addTeam(actor: AuthUser, eventId: number, name: string) {
    await this.assertCanEdit(actor, eventId);
    const [row] = await this.db
      .insert(eventSportTeams)
      .values({ eventId, name })
      .returning()
      .catch(duplicateTeam);
    return row!;
  }

  async renameTeam(actor: AuthUser, eventId: number, teamId: number, name: string) {
    await this.assertCanEdit(actor, eventId);
    const [row] = await this.db
      .update(eventSportTeams)
      .set({ name })
      .where(and(eq(eventSportTeams.id, teamId), eq(eventSportTeams.eventId, eventId)))
      .returning()
      .catch(duplicateTeam);
    if (!row) throw new NotFoundException('Team not found');
    return row;
  }

  /** Removes the team, its players and its matches. */
  async removeTeam(actor: AuthUser, eventId: number, teamId: number) {
    await this.assertCanEdit(actor, eventId);
    const [row] = await this.db
      .delete(eventSportTeams)
      .where(and(eq(eventSportTeams.id, teamId), eq(eventSportTeams.eventId, eventId)))
      .returning({ id: eventSportTeams.id });
    if (!row) throw new NotFoundException('Team not found');
    // Its approved application goes too, so the captain could apply again.
    await this.db
      .delete(eventTeamApplications)
      .where(and(eq(eventTeamApplications.eventId, eventId), isNull(eventTeamApplications.teamId), eq(eventTeamApplications.status, 'approved')));
  }

  // ---------- Players ----------

  async addPlayer(actor: AuthUser, eventId: number, teamId: number, input: PlayerInput) {
    await this.assertConvener(actor, eventId);
    await this.assertTeams(this.db, eventId, [teamId]);
    let name = input.name;
    if (input.userId) {
      const [member] = await this.db
        .select({ fullName: users.fullName })
        .from(users)
        .where(and(eq(users.id, input.userId), eq(users.role, 'member'), eq(users.status, 'active')));
      if (!member || !(await this.isConfirmed(this.db, eventId, input.userId))) {
        throw new BadRequestException(['userId: Pick a member whose registration is confirmed']);
      }
      name = member.fullName;
    }
    const [row] = await this.db
      .insert(eventSportPlayers)
      .values({ eventId, teamId, userId: input.userId, name: name! })
      .returning()
      .catch((error: unknown) => {
        if (pgCode(error) === '23505') throw new ConflictException(`${name} is already in a team`);
        throw error;
      });
    return row!;
  }

  async removePlayer(actor: AuthUser, eventId: number, playerId: number) {
    await this.assertConvener(actor, eventId);
    const [row] = await this.db
      .delete(eventSportPlayers)
      .where(and(eq(eventSportPlayers.id, playerId), eq(eventSportPlayers.eventId, eventId)))
      .returning({ id: eventSportPlayers.id });
    if (!row) throw new NotFoundException('Player not found');
  }

  /** Shares confirmed registrants who are not in a team out over the teams, smallest team first. */
  async shuffle(actor: AuthUser, eventId: number) {
    await this.assertConvener(actor, eventId);
    return this.db.transaction(async (tx) => {
      const teams = await tx
        .select({ id: eventSportTeams.id })
        .from(eventSportTeams)
        .where(eq(eventSportTeams.eventId, eventId))
        .for('update');
      if (!teams.length) throw new ConflictException('Create the teams first');
      const people = await this.unassigned(tx, eventId);
      const sizes = new Map(teams.map((t) => [t.id, 0]));
      const counts = await tx
        .select({ teamId: eventSportPlayers.teamId, n: sql<number>`count(*)::int` })
        .from(eventSportPlayers)
        .where(eq(eventSportPlayers.eventId, eventId))
        .groupBy(eventSportPlayers.teamId);
      for (const c of counts) sizes.set(c.teamId, c.n);

      const shuffled = [...people].sort(() => Math.random() - 0.5);
      const rows = shuffled.map((p) => {
        const [teamId] = [...sizes.entries()].sort((a, b) => a[1] - b[1] || a[0] - b[0])[0]!;
        sizes.set(teamId, sizes.get(teamId)! + 1);
        return { eventId, teamId, userId: p.userId, name: p.fullName };
      });
      if (rows.length) await tx.insert(eventSportPlayers).values(rows);
      return { added: rows.length };
    });
  }

  // ---------- Matches ----------

  async addMatch(actor: AuthUser, eventId: number, input: MatchInput) {
    await this.assertScheduleOpen(actor, eventId);
    await this.assertTeams(this.db, eventId, [input.homeTeamId, input.awayTeamId]);
    const [row] = await this.db.insert(eventMatches).values({ eventId, ...input }).returning();
    return row!;
  }

  async updateMatch(actor: AuthUser, eventId: number, matchId: number, input: MatchInput) {
    await this.assertCanEdit(actor, eventId);
    await this.assertTeams(this.db, eventId, [input.homeTeamId, input.awayTeamId]);
    const [row] = await this.db
      .update(eventMatches)
      .set(input)
      .where(and(eq(eventMatches.id, matchId), eq(eventMatches.eventId, eventId)))
      .returning();
    if (!row) throw new NotFoundException('Match not found');
    return row;
  }

  async removeMatch(actor: AuthUser, eventId: number, matchId: number) {
    await this.assertCanEdit(actor, eventId);
    const [row] = await this.db
      .delete(eventMatches)
      .where(and(eq(eventMatches.id, matchId), eq(eventMatches.eventId, eventId)))
      .returning({ id: eventMatches.id });
    if (!row) throw new NotFoundException('Match not found');
  }

  async clearMatches(actor: AuthUser, eventId: number) {
    await this.assertCanEdit(actor, eventId);
    await this.db.delete(eventMatches).where(eq(eventMatches.eventId, eventId));
  }

  /** Every team plays every other once, labelled "Round 1", "Round 2"... Needs an empty schedule. */
  async generateRoundRobin(actor: AuthUser, eventId: number) {
    const event = await this.assertScheduleOpen(actor, eventId);
    return this.db.transaction(async (tx) => {
      await tx.select({ id: events.id }).from(events).where(eq(events.id, eventId)).for('update');
      const [existing] = await tx
        .select({ id: eventMatches.id })
        .from(eventMatches)
        .where(eq(eventMatches.eventId, eventId))
        .limit(1);
      if (existing) throw new ConflictException('Clear the schedule before generating a new one');
      const teams = await tx
        .select({ id: eventSportTeams.id })
        .from(eventSportTeams)
        .where(eq(eventSportTeams.eventId, eventId))
        .orderBy(asc(eventSportTeams.id));
      if (teams.length < 2) throw new ConflictException('Create at least two teams first');
      const rows = roundRobin(teams.map((t) => t.id)).flatMap((pairs, r) =>
        pairs.map(([homeTeamId, awayTeamId]) => ({
          eventId,
          round: `Round ${r + 1}`,
          homeTeamId,
          awayTeamId,
          place: event.venue,
        })),
      );
      await tx.insert(eventMatches).values(rows);
      return { added: rows.length };
    });
  }

  // ---------- Helpers ----------

  private async event(eventId: number) {
    const [event] = await this.db.select().from(events).where(eq(events.id, eventId));
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  /** Conveners and moderators edit teams and matches of a sports event. */
  private async assertCanEdit(actor: AuthUser, eventId: number) {
    const event = await this.event(eventId);
    if (event.type !== 'sports') throw new ConflictException('Teams and matches are for sports events');
    const role = await this.team.roleOf(eventId, actor);
    if (!role.moderator && !role.convener) {
      throw new ForbiddenException('Only the conveners can manage teams and matches');
    }
    return event;
  }

  /** Players are put in teams by the event's conveners only. */
  private async assertConvener(actor: AuthUser, eventId: number) {
    const event = await this.event(eventId);
    if (event.type !== 'sports') throw new ConflictException('Teams and matches are for sports events');
    if (!(await this.team.roleOf(eventId, actor)).convener) {
      throw new ForbiddenException('Only the conveners add players to teams');
    }
    return event;
  }

  /** Matches are planned once registration has closed (by hand, deadline, full or ended). */
  private async assertScheduleOpen(actor: AuthUser, eventId: number) {
    const event = await this.assertCanEdit(actor, eventId);
    if ((await this.eventsService.window(this.db, event)).open) {
      throw new ConflictException('Close registration before making the match schedule');
    }
    return event;
  }

  private async isConfirmed(db: Db, eventId: number, userId: number) {
    const [row] = await db
      .select({ id: eventRegistrations.id })
      .from(eventRegistrations)
      .where(
        and(
          eq(eventRegistrations.eventId, eventId),
          eq(eventRegistrations.userId, userId),
          eq(eventRegistrations.status, 'confirmed'),
        ),
      );
    return !!row;
  }

  private async assertNameFree(db: Db, eventId: number, name: string) {
    const [taken] = await db
      .select({ id: eventSportTeams.id })
      .from(eventSportTeams)
      .where(and(eq(eventSportTeams.eventId, eventId), sql`lower(${eventSportTeams.name}) = lower(${name})`));
    if (taken) throw new ConflictException('A team with that name already exists');
  }

  /** Waiting applications first, then answered ones (latest first). */
  private applications(eventId: number) {
    return this.db
      .select({
        id: eventTeamApplications.id,
        teamName: eventTeamApplications.teamName,
        note: eventTeamApplications.note,
        status: eventTeamApplications.status,
        reason: eventTeamApplications.reason,
        createdAt: eventTeamApplications.createdAt,
        user: { id: users.id, fullName: users.fullName, username: users.username },
      })
      .from(eventTeamApplications)
      .innerJoin(users, eq(users.id, eventTeamApplications.userId))
      .where(eq(eventTeamApplications.eventId, eventId))
      .orderBy(sql`${eventTeamApplications.status} = 'pending' desc`, desc(eventTeamApplications.updatedAt));
  }

  private async assertTeams(db: Db, eventId: number, ids: number[]) {
    const found = await db
      .select({ id: eventSportTeams.id })
      .from(eventSportTeams)
      .where(and(eq(eventSportTeams.eventId, eventId), inArray(eventSportTeams.id, ids)));
    if (found.length !== new Set(ids).size) throw new BadRequestException(['teamId: Pick a team of this event']);
  }

  private async teamNames(eventId: number) {
    const rows = await this.db
      .select({ name: eventSportTeams.name })
      .from(eventSportTeams)
      .where(eq(eventSportTeams.eventId, eventId));
    return rows.map((r) => r.name.toLowerCase());
  }

  /** Confirmed registrants of the event who are not in a team yet. */
  private unassigned(db: Db, eventId: number) {
    return db
      .select({ userId: users.id, fullName: users.fullName })
      .from(eventRegistrations)
      .innerJoin(users, eq(users.id, eventRegistrations.userId))
      .leftJoin(
        eventSportPlayers,
        and(eq(eventSportPlayers.eventId, eventId), eq(eventSportPlayers.userId, users.id)),
      )
      .where(
        and(
          eq(eventRegistrations.eventId, eventId),
          eq(eventRegistrations.status, 'confirmed'),
          isNull(eventSportPlayers.id),
        ),
      )
      .orderBy(asc(users.fullName));
  }
}

function pgCode(error: unknown) {
  return (error as { cause?: { code?: string } }).cause?.code ?? (error as { code?: string }).code;
}

function duplicateTeam(error: unknown): never {
  if (pgCode(error) === '23505') throw new ConflictException('A team with that name already exists');
  throw error;
}
