import { Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { RolePolicy } from '../auth/role.policy.js';
import type { Database } from '../db/database.js';
import { uniqueViolation } from '../db/pg-errors.js';
import { committeePosts, departments, upazilas } from '../db/schema.js';

/** The three admin-managed dropdowns. Entries are switched off, never deleted, so old records keep their names. */
const TABLES = { departments, upazilas, 'committee-posts': committeePosts } as const;
type Kind = keyof typeof TABLES;

const kindSchema = z.enum(['departments', 'upazilas', 'committee-posts']);
const idSchema = z.coerce.number().int().positive();
const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  rank: z.number().int().min(0).max(1000).optional(), // committee posts: display order
});
const updateSchema = z
  .object({ name: z.string().trim().min(1).max(120), active: z.boolean(), rank: z.number().int().min(0).max(1000) })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

@Can(RolePolicy, 'administer')
@Controller('admin/lists')
export class ListsAdminController {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly audit: AuditService,
  ) {}

  /** All entries, active or not. */
  @Get(':kind')
  list(@Param('kind', { schema: kindSchema }) kind: Kind) {
    const table = TABLES[kind];
    return this.db.select().from(table).orderBy(asc(table.name));
  }

  @Post(':kind')
  async create(
    @CurrentUser('id') actorId: number,
    @Param('kind', { schema: kindSchema }) kind: Kind,
    @Body({ schema: createSchema }) body: z.infer<typeof createSchema>,
  ) {
    try {
      return await this.db.transaction(async (tx) => {
        const values = kind === 'committee-posts' ? { name: body.name, rank: body.rank ?? 0 } : { name: body.name };
        const [row] = await tx.insert(TABLES[kind]).values(values).returning();
        await this.audit.record(tx, {
          actorId,
          action: 'list.create',
          targetType: kind,
          targetId: row!.id,
          summary: `Added "${body.name}" to ${kind}`,
          after: row,
        });
        return row;
      });
    } catch (error) {
      if (uniqueViolation(error) !== undefined) throw new ConflictException('That name already exists');
      throw error;
    }
  }

  @Patch(':kind/:id')
  async update(
    @CurrentUser('id') actorId: number,
    @Param('kind', { schema: kindSchema }) kind: Kind,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateSchema }) body: z.infer<typeof updateSchema>,
  ) {
    const table = TABLES[kind];
    const changes = kind === 'committee-posts' ? body : { name: body.name, active: body.active };
    try {
      return await this.db.transaction(async (tx) => {
        const [before] = await tx.select().from(table).where(eq(table.id, id));
        if (!before) throw new NotFoundException('Entry not found');
        const [after] = await tx.update(table).set(changes).where(eq(table.id, id)).returning();
        await this.audit.record(tx, {
          actorId,
          action: 'list.update',
          targetType: kind,
          targetId: id,
          summary: `Changed "${before.name}" in ${kind}`,
          before,
          after,
        });
        return after;
      });
    } catch (error) {
      if (uniqueViolation(error) !== undefined) throw new ConflictException('That name already exists');
      throw error;
    }
  }
}
