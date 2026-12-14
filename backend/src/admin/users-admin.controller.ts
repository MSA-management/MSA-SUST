import {
  BadRequestException,
  Body,
  ConflictException,
  ForbiddenException,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser, PasswordHasher, SignInService } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { RolePolicy } from '../auth/role.policy.js';
import type { Database } from '../db/database.js';
import { uniqueViolation } from '../db/pg-errors.js';
import { advisors, departments, users } from '../db/schema.js';
import type { AuthUser } from '../users/user.types.js';

const idSchema = z.coerce.number().int().positive();
const searchSchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'suspended', 'deleted']).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  kind: z.enum(['members', 'staff']).default('members'),
});
const statusSchema = z.object({ status: z.enum(['active', 'suspended', 'deleted']) });
const roleSchema = z.object({ role: z.enum(['moderator', 'admin']) });
/** A staff account needs only an email and a password; the admin shares them with the person. */
const createStaffSchema = z.object({
  email: z.email().trim().max(200),
  password: z.string().min(8).max(200),
  role: z.enum(['moderator', 'admin']),
  fullName: z.string().trim().min(2).max(100).optional(),
});
type Role = 'member' | 'moderator' | 'admin';
const STAFF: Role[] = ['moderator', 'admin'];

/**
 * Users (plan.md, Module 9). Member accounts and staff accounts (moderators, admins) are kept
 * apart: staff accounts are created here by an admin and never act as members.
 * Moderators search members; passwords are reset only on request (see password-reset/).
 * Admins also manage staff accounts, suspend, restore, soft delete, and switch staff between
 * moderator and admin. The Advisor tag is given through the advisors API; the Alumni tag is the
 * member's own choice. Everything is audit-logged.
 */
@Controller('admin/users')
export class UsersAdminController {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly audit: AuditService,
    private readonly passwordHasher: PasswordHasher,
    private readonly signInService: SignInService,
  ) {}

  @Can(RolePolicy, 'moderate')
  @Get()
  async search(@CurrentUser() actor: AuthUser, @Query({ schema: searchSchema }) q: z.infer<typeof searchSchema>) {
    if (q.kind === 'staff' && actor.role !== 'admin') throw new ForbiddenException('Admins only');
    const conditions: SQL[] = [
      q.kind === 'staff' ? inArray(users.role, STAFF) : eq(users.role, 'member'),
    ];
    if (q.search) {
      const like = `%${q.search.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
      conditions.push(or(ilike(users.fullName, like), ilike(users.username, like), ilike(users.email, like))!);
    }
    if (q.status) conditions.push(eq(users.status, q.status));
    const where = and(...conditions);
    const [items, [total]] = await Promise.all([
      this.db
        .select({
          id: users.id,
          username: users.username,
          fullName: users.fullName,
          email: users.email,
          role: users.role,
          status: users.status,
          session: users.session,
          department: departments.name,
          isGraduated: users.isGraduated,
          departmentId: users.departmentId,
          advisorId: advisors.id, // set when the member has the Advisor tag
          advisorPost: advisors.post,
          mustChangePassword: users.mustChangePassword,
          createdAt: users.createdAt,
        })
        .from(users)
        .leftJoin(departments, eq(departments.id, users.departmentId))
        .leftJoin(advisors, eq(advisors.userId, users.id))
        .where(where)
        .orderBy(asc(users.fullName))
        .limit(25)
        .offset((q.page - 1) * 25),
      this.db.select({ n: count() }).from(users).where(where),
    ]);
    return { items, total: total?.n ?? 0, page: q.page, pageSize: 25 };
  }

  /** Create a moderator or admin account from just an email and a password. */
  @Can(RolePolicy, 'administer')
  @Post('staff')
  async createStaff(@CurrentUser() actor: AuthUser, @Body({ schema: createStaffSchema }) body: z.infer<typeof createStaffSchema>) {
    const passwordHash = await this.passwordHasher.hash(body.password);
    const localPart = body.email.split('@')[0]!;
    try {
      return await this.db.transaction(async (tx) => {
        const username = await this.freeUsername(tx, localPart);
        const [created] = await tx
          .insert(users)
          .values({ username, email: body.email, passwordHash, fullName: body.fullName ?? localPart, role: body.role })
          .returning({ id: users.id, username: users.username, email: users.email, role: users.role });
        await this.audit.record(tx, {
          actorId: actor.id,
          action: 'user.staff_create',
          targetType: 'user',
          targetId: created!.id,
          summary: `Created ${body.role} account @${created!.username} (${created!.email})`,
          after: created,
        });
        return created!;
      });
    } catch (error) {
      if (uniqueViolation(error) !== undefined) throw new ConflictException('An account with this email already exists');
      throw error;
    }
  }

  /** Username from the email's first part, made valid and unique (rahim, rahim2, ...). */
  private async freeUsername(tx: Pick<Database, 'select'>, localPart: string) {
    let base = localPart.replace(/[^a-zA-Z0-9_.]/g, '').slice(0, 24) || 'staff';
    if (base.length < 3) base = `${base}staff`;
    for (let n = 1; n < 1000; n++) {
      const candidate = n === 1 ? base : `${base}${n}`;
      const [taken] = await tx
        .select({ id: users.id })
        .from(users)
        .where(sql`lower(${users.username}) = ${candidate.toLowerCase()}`);
      if (!taken) return candidate;
    }
    throw new ConflictException('Could not pick a username');
  }

  @Can(RolePolicy, 'administer')
  @Patch(':id/status')
  async setStatus(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: statusSchema }) body: z.infer<typeof statusSchema>,
  ) {
    if (actor.id === id) throw new BadRequestException("You can't change your own account status");
    const verb = { active: 'Restored', suspended: 'Suspended', deleted: 'Soft-deleted' }[body.status];
    const result = await this.change(actor, id, { status: body.status }, `user.${body.status === 'active' ? 'restore' : body.status === 'suspended' ? 'suspend' : 'delete'}`, (u) => `${verb} @${u}`);
    if (body.status !== 'active') await this.signInService.signOutEverywhere(String(id));
    return result;
  }

  @Can(RolePolicy, 'administer')
  @Patch(':id/role')
  async setRole(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: roleSchema }) body: z.infer<typeof roleSchema>,
  ) {
    if (actor.id === id) throw new BadRequestException("You can't change your own role");
    await this.assertTarget(id, STAFF); // members stay members; create a staff account instead
    return this.change(actor, id, { role: body.role }, 'user.role_change', (u) => `Made @${u} ${body.role}`);
  }

  /** 404 if the user doesn't exist, 403 if this action doesn't apply to their kind of account. */
  private async assertTarget(id: number, allowed: Role[]) {
    const [target] = await this.db.select({ role: users.role }).from(users).where(eq(users.id, id));
    if (!target) throw new NotFoundException('User not found');
    if (!allowed.includes(target.role)) throw new ForbiddenException('Not allowed for this account');
  }

  private change(
    actor: AuthUser,
    id: number,
    changes: Partial<typeof users.$inferInsert>,
    action: string,
    summary: (username: string) => string,
  ) {
    return this.db.transaction(async (tx) => {
      const [before] = await tx
        .select({ username: users.username, status: users.status, role: users.role, isGraduated: users.isGraduated })
        .from(users)
        .where(eq(users.id, id))
        .for('update');
      if (!before) throw new NotFoundException('User not found');
      const [after] = await tx
        .update(users)
        .set(changes)
        .where(eq(users.id, id))
        .returning({ id: users.id, status: users.status, role: users.role, isGraduated: users.isGraduated });
      await this.audit.record(tx, {
        actorId: actor.id,
        action,
        targetType: 'user',
        targetId: id,
        summary: summary(before.username),
        before,
        after,
      });
      return after;
    });
  }
}
