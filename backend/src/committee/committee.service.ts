import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, ilike, isNotNull, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import { committeeMembers, committeePosts, committeeSessions, departments, users } from '../db/schema.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { AuthUser } from '../users/user.types.js';

const optionalText = (max: number) =>
  z.string().trim().max(max).transform((v) => v || null).nullable().default(null);

export const committeeInputSchema = z
  .object({
    name: z.string().trim().min(2).max(40), // e.g. "2025-26"
    startYear: z.number().int().min(1950).max(2100),
    endYear: z.number().int().min(1950).max(2100),
    isCurrent: z.boolean().default(false),
    members: z
      .array(
        z.object({
          userId: z.number().int().positive().nullable().default(null), // picked with autofill
          displayName: z.string().trim().min(2).max(100),
          post: z.string().trim().min(2).max(80),
          rank: z.number().int().min(0).max(1000).default(0),
          academicSession: optionalText(10),
          departmentId: z.number().int().positive().nullable().default(null),
          phone: z
            .string()
            .trim()
            .max(20)
            .refine((v) => v === '' || /^\+?[0-9 -]{6,20}$/.test(v), 'Use digits only')
            .transform((v) => v || null)
            .nullable()
            .default(null),
          email: z.union([z.email().max(200), z.literal('')]).transform((v) => v || null).nullable().default(null),
        }),
      )
      .min(1)
      .max(100),
  })
  .refine((v) => v.endYear >= v.startYear, { path: ['endYear'], message: 'Must not be before the start year' });
export type CommitteeInput = z.infer<typeof committeeInputSchema>;

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type PendingChange = { data: CommitteeInput; submittedBy: number; submittedAt: string };

const isStaff = (u: AuthUser | null) => u?.role === 'moderator' || u?.role === 'admin';

/**
 * Committees by session (plan.md, Module 5). Every submission (new committee or edit) is kept
 * in `pendingRevision` until an admin approves; for an approved committee the live version
 * stays unchanged meanwhile. Only one committee is current: approving one marked current
 * unsets the previous one in the same transaction.
 */
@Injectable()
export class CommitteeService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Approved committees, newest first (the dropdown of sessions). */
  sessions() {
    return this.db
      .select({
        id: committeeSessions.id,
        name: committeeSessions.name,
        startYear: committeeSessions.startYear,
        endYear: committeeSessions.endYear,
        isCurrent: committeeSessions.isCurrent,
      })
      .from(committeeSessions)
      .where(eq(committeeSessions.status, 'approved'))
      .orderBy(desc(committeeSessions.isCurrent), desc(committeeSessions.startYear));
  }

  posts() {
    return this.db
      .select({ id: committeePosts.id, name: committeePosts.name, rank: committeePosts.rank })
      .from(committeePosts)
      .where(eq(committeePosts.active, true))
      .orderBy(asc(committeePosts.rank), asc(committeePosts.name));
  }

  review() {
    return this.db
      .select({
        id: committeeSessions.id,
        name: committeeSessions.name,
        status: committeeSessions.status,
        rejectionReason: committeeSessions.rejectionReason,
        hasPendingChange: isNotNull(committeeSessions.pendingRevision),
        updatedAt: committeeSessions.updatedAt,
        createdBy: users.fullName,
      })
      .from(committeeSessions)
      .innerJoin(users, eq(users.id, committeeSessions.createdBy))
      .where(or(ne(committeeSessions.status, 'approved'), isNotNull(committeeSessions.pendingRevision)))
      .orderBy(desc(committeeSessions.updatedAt));
  }

  /** One committee with its members in post order. Phone and email only for signed-in viewers. */
  async get(id: number, viewer: AuthUser | null) {
    const [session] = await this.db.select().from(committeeSessions).where(eq(committeeSessions.id, id));
    if (!session || (session.status !== 'approved' && !isStaff(viewer))) {
      throw new NotFoundException('Committee not found');
    }
    const members = await this.db
      .select({
        id: committeeMembers.id,
        userId: committeeMembers.userId,
        displayName: committeeMembers.displayName,
        post: committeeMembers.post,
        rank: committeeMembers.rank,
        academicSession: committeeMembers.academicSession,
        departmentId: committeeMembers.departmentId,
        department: departments.name,
        phone: committeeMembers.phone,
        email: committeeMembers.email,
        photoUrl: users.photoUrl,
        username: users.username,
      })
      .from(committeeMembers)
      .leftJoin(departments, eq(departments.id, committeeMembers.departmentId))
      .leftJoin(users, and(eq(users.id, committeeMembers.userId), eq(users.status, 'active')))
      .where(eq(committeeMembers.committeeSessionId, id))
      .orderBy(asc(committeeMembers.rank), asc(committeeMembers.id));

    const { pendingRevision, ...rest } = session;
    return {
      ...rest,
      rejectionReason: isStaff(viewer) ? session.rejectionReason : null,
      pendingChange: isStaff(viewer) ? (pendingRevision as PendingChange | null) : null,
      members: members.map((m) => (viewer ? m : { ...m, phone: null, email: null })),
    };
  }

  /** Autofill: find members by name to fill a committee entry. */
  searchMembers(q: string) {
    const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    return this.db
      .select({
        id: users.id,
        fullName: users.fullName,
        username: users.username,
        session: users.session,
        departmentId: users.departmentId,
        department: departments.name,
        email: users.email,
        // A phone the member keeps hidden is not copied into a committee.
        phone: sql<string | null>`case when ${users.phoneVisibility} = 'hidden' then null else ${users.phone} end`,
      })
      .from(users)
      .innerJoin(departments, eq(departments.id, users.departmentId))
      .where(and(eq(users.status, 'active'), eq(users.role, 'member'), ilike(users.fullName, like)))
      .orderBy(asc(users.fullName))
      .limit(10);
  }

  async create(actor: AuthUser, input: CommitteeInput) {
    return this.db.transaction(async (tx) => {
      const [session] = await tx
        .insert(committeeSessions)
        .values({
          name: input.name,
          startYear: input.startYear,
          endYear: input.endYear,
          isCurrent: false, // set on approval
          status: 'pending',
          createdBy: actor.id,
          pendingRevision: this.change(actor, input),
        })
        .returning();
      await this.replaceMembers(tx, session!.id, input);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'committee.create',
        targetType: 'committee_session',
        targetId: session!.id,
        summary: `Created committee ${input.name} (waiting for approval)`,
        after: input,
      });
      await this.notifyAdmins(tx, actor, `submitted the ${input.name} committee`);
      return { id: session!.id, status: 'pending' as const };
    });
  }

  async update(actor: AuthUser, id: number, input: CommitteeInput) {
    return this.db.transaction(async (tx) => {
      const session = await this.lock(tx, id);
      const before = await this.snapshot(tx, session.id);
      if (session.status === 'approved') {
        // Live committee: keep it as is until the admin approves the edit.
        await tx
          .update(committeeSessions)
          .set({ pendingRevision: this.change(actor, input), rejectionReason: null })
          .where(eq(committeeSessions.id, id));
      } else {
        await tx
          .update(committeeSessions)
          .set({
            name: input.name,
            startYear: input.startYear,
            endYear: input.endYear,
            status: 'pending',
            rejectionReason: null,
            pendingRevision: this.change(actor, input),
          })
          .where(eq(committeeSessions.id, id));
        await this.replaceMembers(tx, id, input);
      }
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'committee.edit',
        targetType: 'committee_session',
        targetId: id,
        summary: `Submitted changes to committee ${input.name}`,
        before,
        after: input,
      });
      await this.notifyAdmins(tx, actor, `edited the ${input.name} committee`);
      return { id, status: session.status === 'approved' ? 'approved' : 'pending' };
    });
  }

  async approve(actor: AuthUser, id: number) {
    return this.db.transaction(async (tx) => {
      const session = await this.lock(tx, id);
      const change = session.pendingRevision as PendingChange | null;
      if (!change) throw new ConflictException('Nothing to approve on this committee');
      const before = await this.snapshot(tx, id);
      const { data } = change;

      if (data.isCurrent) {
        await tx
          .update(committeeSessions)
          .set({ isCurrent: false })
          .where(and(eq(committeeSessions.isCurrent, true), ne(committeeSessions.id, id)));
      }
      await tx
        .update(committeeSessions)
        .set({
          name: data.name,
          startYear: data.startYear,
          endYear: data.endYear,
          isCurrent: data.isCurrent,
          status: 'approved',
          rejectionReason: null,
          pendingRevision: null,
          approvedBy: actor.id,
        })
        .where(eq(committeeSessions.id, id));
      await this.replaceMembers(tx, id, data);

      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'committee.approve',
        targetType: 'committee_session',
        targetId: id,
        summary: `Approved committee ${data.name}${data.isCurrent ? ' (now current)' : ''}`,
        before,
        after: data,
      });
      await this.notifications.notifyUsers(tx, [change.submittedBy], {
        type: 'committee.approved',
        title: 'Committee approved',
        body: `The ${data.name} committee is live.`,
        link: `/committee?session=${id}`,
      });
      if (data.isCurrent && !session.isCurrent) {
        await this.notifications.notifyRoles(
          tx,
          ['member', 'moderator', 'admin'],
          {
            type: 'committee.published',
            title: 'New committee',
            body: `Meet the ${data.name} committee.`,
            link: '/committee',
          },
          [actor.id],
        );
      }
      return { id, status: 'approved' as const };
    });
  }

  async reject(actor: AuthUser, id: number, reason: string) {
    return this.db.transaction(async (tx) => {
      const session = await this.lock(tx, id);
      const change = session.pendingRevision as PendingChange | null;
      if (!change) throw new ConflictException('Nothing to reject on this committee');
      await tx
        .update(committeeSessions)
        .set({
          pendingRevision: null,
          rejectionReason: reason,
          ...(session.status === 'pending' ? { status: 'rejected' as const } : {}),
        })
        .where(eq(committeeSessions.id, id));
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'committee.reject',
        targetType: 'committee_session',
        targetId: id,
        summary: `Rejected changes to committee ${change.data.name}: ${reason}`,
        before: change.data,
        after: { reason },
      });
      await this.notifications.notifyUsers(tx, [change.submittedBy], {
        type: 'committee.rejected',
        title: 'Committee not approved',
        body: `${change.data.name}: ${reason}`,
        link: `/committee/${id}/edit`,
      });
      return { id };
    });
  }

  // ---------- Helpers ----------

  private change(actor: AuthUser, data: CommitteeInput): PendingChange {
    return { data, submittedBy: actor.id, submittedAt: new Date().toISOString() };
  }

  private async lock(tx: Tx, id: number) {
    const [session] = await tx.select().from(committeeSessions).where(eq(committeeSessions.id, id)).for('update');
    if (!session) throw new NotFoundException('Committee not found');
    return session;
  }

  private async replaceMembers(tx: Tx, sessionId: number, input: CommitteeInput) {
    await tx.delete(committeeMembers).where(eq(committeeMembers.committeeSessionId, sessionId));
    await tx.insert(committeeMembers).values(input.members.map((m) => ({ ...m, committeeSessionId: sessionId })));
  }

  private async snapshot(tx: Tx, sessionId: number) {
    const [session] = await tx
      .select({ name: committeeSessions.name, startYear: committeeSessions.startYear, endYear: committeeSessions.endYear, isCurrent: committeeSessions.isCurrent })
      .from(committeeSessions)
      .where(eq(committeeSessions.id, sessionId));
    const members = await tx
      .select({ displayName: committeeMembers.displayName, post: committeeMembers.post, rank: committeeMembers.rank, phone: committeeMembers.phone })
      .from(committeeMembers)
      .where(eq(committeeMembers.committeeSessionId, sessionId));
    return { ...session, members };
  }

  private notifyAdmins(tx: Tx, actor: AuthUser, what: string) {
    return this.notifications.notifyRoles(tx, ['admin'], {
      type: 'committee.submitted',
      title: 'Committee to approve',
      body: `${actor.fullName} ${what}.`,
      link: '/manage/approvals',
    });
  }
}

