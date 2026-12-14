import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Throttle } from '@nestjs/throttler';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, count, desc, eq, gte, lt, lte, notLike, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { RolePolicy } from '../auth/role.policy.js';
import type { Database } from '../db/database.js';
import { auditLogs, departments, upazilas, users } from '../db/schema.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import type { AuthUser } from '../users/user.types.js';

const auditQuerySchema = z.object({
  actorId: z.coerce.number().int().positive().optional(),
  action: z.string().trim().max(60).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  before: z.coerce.number().int().positive().optional(), // cursor: rows with a smaller id
  // Action groups to leave out, e.g. "post,announcement" skips "post.*" and "announcement.*"
  // (used while a module is hidden in the UI).
  exclude: z
    .string()
    .max(200)
    .transform((v) => v.split(',').map((g) => g.trim()).filter((g) => /^[a-z_]+$/.test(g)))
    .optional(),
});

const announcementSchema = z.object({
  title: z.string().trim().min(3).max(120),
  text: z.string().trim().min(1).max(1000),
  link: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === '' || /^(https:\/\/|\/)/.test(v), 'Use an https:// link or a path like /events')
    .transform((v) => v || null)
    .nullable()
    .default(null),
});

@Controller('admin')
export class InsightsController {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Read-only audit table, newest first, 50 rows per page (cursor = last id seen). */
  @Can(RolePolicy, 'moderate')
  @Get('audit')
  async auditLog(@Query({ schema: auditQuerySchema }) q: z.infer<typeof auditQuerySchema>) {
    const conditions: SQL[] = [];
    if (q.actorId) conditions.push(eq(auditLogs.actorId, q.actorId));
    if (q.action) conditions.push(eq(auditLogs.action, q.action));
    for (const group of q.exclude ?? []) conditions.push(notLike(auditLogs.action, `${group}.%`));
    if (q.from) conditions.push(gte(auditLogs.createdAt, q.from));
    if (q.to) conditions.push(lte(auditLogs.createdAt, q.to));
    if (q.before) conditions.push(lt(auditLogs.id, q.before));
    const rows = await this.db
      .select({
        id: auditLogs.id,
        createdAt: auditLogs.createdAt,
        action: auditLogs.action,
        targetType: auditLogs.targetType,
        targetId: auditLogs.targetId,
        summary: auditLogs.summary, // before/after values stay in the database; the panel doesn't show them
        actor: { id: users.id, fullName: users.fullName, username: users.username },
      })
      .from(auditLogs)
      .innerJoin(users, eq(users.id, auditLogs.actorId))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(auditLogs.id))
      .limit(51);
    return { items: rows.slice(0, 50), nextBefore: rows.length > 50 ? rows[49]!.id : null };
  }

  /** The distinct actions, for the filter dropdown. */
  @Can(RolePolicy, 'moderate')
  @Get('audit/actions')
  async auditActions() {
    const rows = await this.db.selectDistinct({ action: auditLogs.action }).from(auditLogs).orderBy(auditLogs.action);
    return rows.map((r) => r.action);
  }

  /** Active members by department, session and upazila. Suspended and deleted are excluded. */
  @Can(RolePolicy, 'administer')
  @Get('demographics')
  async demographics() {
    // Members only: staff accounts have no department, session or upazila.
    const active = and(eq(users.status, 'active'), eq(users.role, 'member'));
    const [byDepartment, bySession, byUpazila, [total]] = await Promise.all([
      this.db
        .select({ label: departments.name, count: count() })
        .from(users)
        .innerJoin(departments, eq(departments.id, users.departmentId))
        .where(active)
        .groupBy(departments.name)
        .orderBy(desc(count())),
      this.db
        .select({ label: users.session, count: count() })
        .from(users)
        .where(active)
        .groupBy(users.session)
        .orderBy(desc(users.session)),
      this.db
        .select({ label: upazilas.name, count: count() })
        .from(users)
        .innerJoin(upazilas, eq(upazilas.id, users.upazilaId))
        .where(active)
        .groupBy(upazilas.name)
        .orderBy(desc(count())),
      this.db.select({ n: count() }).from(users).where(active),
    ]);
    return { total: total?.n ?? 0, byDepartment, bySession, byUpazila };
  }

  /** An announcement goes to every active member as a notification (they can turn these off). */
  @Can(RolePolicy, 'moderate')
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post('announcements')
  announce(@CurrentUser() actor: AuthUser, @Body({ schema: announcementSchema }) body: z.infer<typeof announcementSchema>) {
    return this.db.transaction(async (tx) => {
      const message = { type: 'announcement', title: body.title, body: body.text, ...(body.link ? { link: body.link } : {}) };
      await this.notifications.notifyRoles(tx, ['member', 'moderator', 'admin'], message);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'announcement.send',
        targetType: 'announcement',
        summary: `Sent announcement "${body.title}"`,
        after: body,
      });
      return { sent: true };
    });
  }
}
