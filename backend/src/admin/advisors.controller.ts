import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { optionalPhone } from '../common/phone.js';
import { AuditService } from '../audit/audit.service.js';
import { RolePolicy } from '../auth/role.policy.js';
import type { Database } from '../db/database.js';
import { isForeignKeyViolation, uniqueViolation } from '../db/pg-errors.js';
import { advisors, departments, users } from '../db/schema.js';

const advisorSchema = z.object({
  name: z.string().trim().min(2).max(100),
  departmentId: z.number().int().positive().nullable().default(null),
  post: z.string().trim().min(2).max(80), // Lecturer, Professor, ...
  photoUrl: z.url().max(500).nullable().default(null),
  email: z
    .union([z.literal(''), z.email().max(200)])
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .default(null),
  phone: optionalPhone.default(null),
  userId: z.number().int().positive().nullable().default(null), // set to give a member the Advisor tag
});
const idSchema = z.coerce.number().int().positive();

/**
 * Advisors (teachers). An admin assigns the Advisor tag to a member (with their post) or
 * creates an entry for a teacher who has no login (plan.md, Modules 4 and 9).
 */
@Can(RolePolicy, 'administer')
@Controller('admin/advisors')
export class AdvisorsController {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly audit: AuditService,
  ) {}

  @Get()
  list() {
    return this.db
      .select({
        id: advisors.id,
        name: advisors.name,
        post: advisors.post,
        photoUrl: advisors.photoUrl,
        email: advisors.email,
        phone: advisors.phone,
        departmentId: advisors.departmentId,
        department: departments.name,
        userId: advisors.userId,
        username: users.username,
      })
      .from(advisors)
      .leftJoin(departments, eq(departments.id, advisors.departmentId))
      .leftJoin(users, eq(users.id, advisors.userId))
      .orderBy(asc(advisors.name));
  }

  @Post()
  create(@CurrentUser('id') actorId: number, @Body({ schema: advisorSchema }) body: z.infer<typeof advisorSchema>) {
    return this.save(actorId, null, body);
  }

  @Patch(':id')
  update(
    @CurrentUser('id') actorId: number,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: advisorSchema }) body: z.infer<typeof advisorSchema>,
  ) {
    return this.save(actorId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser('id') actorId: number, @Param('id', { schema: idSchema }) id: number) {
    await this.db.transaction(async (tx) => {
      const [before] = await tx.delete(advisors).where(eq(advisors.id, id)).returning();
      if (!before) throw new NotFoundException('Advisor not found');
      await this.audit.record(tx, {
        actorId,
        action: 'advisor.delete',
        targetType: 'advisor',
        targetId: id,
        summary: `Removed advisor "${before.name}"`,
        before,
      });
    });
  }

  private async save(actorId: number, id: number | null, body: z.infer<typeof advisorSchema>) {
    if (body.userId !== null) {
      // Only member accounts can carry the Advisor tag (staff accounts are not members).
      const [target] = await this.db.select({ role: users.role }).from(users).where(eq(users.id, body.userId));
      if (!target) throw new NotFoundException('Unknown member');
      if (target.role !== 'member') throw new BadRequestException('Only member accounts can be advisors');
    }
    try {
      return await this.db.transaction(async (tx) => {
        let before: unknown = null;
        let row;
        if (id === null) {
          [row] = await tx.insert(advisors).values(body).returning();
        } else {
          [before] = await tx.select().from(advisors).where(eq(advisors.id, id));
          if (!before) throw new NotFoundException('Advisor not found');
          [row] = await tx.update(advisors).set(body).where(eq(advisors.id, id)).returning();
        }
        await this.audit.record(tx, {
          actorId,
          action: id === null ? 'advisor.create' : 'advisor.update',
          targetType: 'advisor',
          targetId: row!.id,
          summary: `${id === null ? 'Added' : 'Edited'} advisor "${row!.name}" (${row!.post})${row!.userId ? ' linked to a member' : ''}`,
          before,
          after: row,
        });
        return row;
      });
    } catch (error) {
      if (uniqueViolation(error) !== undefined) throw new ConflictException('That member is already an advisor');
      if (isForeignKeyViolation(error)) throw new NotFoundException('Unknown member or department');
      throw error;
    }
  }
}
