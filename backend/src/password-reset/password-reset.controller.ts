import { randomInt } from 'node:crypto';
import { Body, Controller, ForbiddenException, Get, HttpCode, NotFoundException, Param, Post } from '@nestjs/common';
import { CurrentUser, PasswordHasher, Public, SignInService } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { InjectDrizzle } from '@nestjs/drizzle';
import { Throttle } from '@nestjs/throttler';
import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { RolePolicy } from '../auth/role.policy.js';
import type { Database } from '../db/database.js';
import { passwordResetRequests, users } from '../db/schema.js';
import type { AuthUser, Role } from '../users/user.types.js';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .default(null);

const requestSchema = z.object({
  login: z.string().trim().min(1).max(200), // username or email
  contact: optionalText(200), // how staff can reach them with the new password
  message: optionalText(500),
});
const idSchema = z.coerce.number().int().positive();

/** Easy to read out over the phone: no 0/O or 1/l/I. */
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const temporaryPassword = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

/** Whose requests a staff member may handle: moderators members only, admins everyone. */
const handles = (actor: AuthUser): Role[] => (actor.role === 'admin' ? ['member', 'moderator', 'admin'] : ['member']);

/**
 * Forgot password, by request only. Someone asks from the sign-in page; a moderator (members)
 * or an admin (anyone) then issues a one-time temporary password and passes it on privately.
 * Staff can't reset a password nobody asked for.
 */
@Controller('password-reset/requests')
export class PasswordResetController {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly audit: AuditService,
    private readonly passwordHasher: PasswordHasher,
    private readonly signInService: SignInService,
  ) {}

  /**
   * Same answer whether or not the account exists, so the form can't be used to find out
   * which usernames or emails are registered. Asking again updates the open request.
   */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post()
  @HttpCode(202)
  async request(@Body({ schema: requestSchema }) body: z.infer<typeof requestSchema>) {
    const login = body.login.toLowerCase();
    const [user] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          sql`(lower(${users.username}) = ${login} or lower(${users.email}) = ${login})`,
          eq(users.status, 'active'),
        ),
      );
    if (user) {
      await this.db
        .insert(passwordResetRequests)
        .values({ userId: user.id, contact: body.contact, message: body.message })
        .onConflictDoUpdate({
          target: passwordResetRequests.userId,
          targetWhere: sql`${passwordResetRequests.status} = 'open'`,
          set: { contact: body.contact, message: body.message, createdAt: sql`now()` },
        });
    }
    return { received: true };
  }

  /** Open requests this staff member may handle (never their own), oldest first. */
  @Can(RolePolicy, 'moderate')
  @Get()
  list(@CurrentUser() actor: AuthUser) {
    return this.db
      .select({
        id: passwordResetRequests.id,
        contact: passwordResetRequests.contact,
        message: passwordResetRequests.message,
        createdAt: passwordResetRequests.createdAt,
        userId: users.id,
        username: users.username,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        role: users.role,
      })
      .from(passwordResetRequests)
      .innerJoin(users, eq(users.id, passwordResetRequests.userId))
      .where(
        and(
          eq(passwordResetRequests.status, 'open'),
          inArray(users.role, handles(actor)),
          ne(users.id, actor.id),
        ),
      )
      .orderBy(asc(passwordResetRequests.createdAt));
  }

  /**
   * Issue a temporary password for an open request. The member must replace it at next
   * sign-in, and their other sessions end now.
   */
  @Can(RolePolicy, 'moderate')
  @Post(':id/resolve')
  @HttpCode(200)
  async resolve(@CurrentUser() actor: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    const password = temporaryPassword();
    const passwordHash = await this.passwordHasher.hash(password);
    const userId = await this.db.transaction(async (tx) => {
      const target = await this.lockOpen(tx, actor, id);
      await tx.update(users).set({ passwordHash, mustChangePassword: true }).where(eq(users.id, target.userId));
      await tx
        .update(passwordResetRequests)
        .set({ status: 'done', handledBy: actor.id, handledAt: new Date() })
        .where(eq(passwordResetRequests.id, id));
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'user.password_reset',
        targetType: 'user',
        targetId: target.userId,
        summary: `Reset the password of @${target.username} on their request`,
      });
      return target.userId;
    });
    await this.signInService.signOutEverywhere(String(userId));
    return { temporaryPassword: password };
  }

  /** Close a request without changing the password (spam, or the person remembered it). */
  @Can(RolePolicy, 'moderate')
  @Post(':id/dismiss')
  @HttpCode(204)
  async dismiss(@CurrentUser() actor: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    await this.db.transaction(async (tx) => {
      const target = await this.lockOpen(tx, actor, id);
      await tx
        .update(passwordResetRequests)
        .set({ status: 'dismissed', handledBy: actor.id, handledAt: new Date() })
        .where(eq(passwordResetRequests.id, id));
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'user.password_reset_dismiss',
        targetType: 'user',
        targetId: target.userId,
        summary: `Dismissed the password request of @${target.username}`,
      });
    });
  }

  /** The open request, locked, after checking this staff member may handle it. */
  private async lockOpen(tx: Parameters<Parameters<Database['transaction']>[0]>[0], actor: AuthUser, id: number) {
    const [row] = await tx
      .select({ userId: users.id, username: users.username, role: users.role, status: passwordResetRequests.status })
      .from(passwordResetRequests)
      .innerJoin(users, eq(users.id, passwordResetRequests.userId))
      .where(eq(passwordResetRequests.id, id))
      .for('update', { of: passwordResetRequests });
    if (!row || row.status !== 'open') throw new NotFoundException('Request not found or already handled');
    if (row.userId === actor.id || !handles(actor).includes(row.role)) {
      throw new ForbiddenException('Not allowed for this account');
    }
    return row;
  }
}
