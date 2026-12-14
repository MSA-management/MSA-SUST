import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { educations } from '../db/schema.js';
import type { AuthUser } from '../users/user.types.js';
import type { EducationInput } from './profile.schemas.js';

const MAX_ENTRIES = 10;

/** Columns shown wherever education appears (own profile and directory profile). */
export const educationColumns = {
  id: educations.id,
  institution: educations.institution,
  degree: educations.degree,
  subject: educations.subject,
  startYear: educations.startYear,
  endYear: educations.endYear,
};

/** Newest first: still studying, then by end year, then by start year. */
export const educationOrder = [
  sql`${educations.endYear} is null desc`,
  desc(educations.endYear),
  desc(educations.startYear),
  desc(educations.id),
];

/** A member's own education entries. Staff accounts have none. */
@Injectable()
export class EducationService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  list(userId: number) {
    return this.db
      .select(educationColumns)
      .from(educations)
      .where(eq(educations.userId, userId))
      .orderBy(...educationOrder);
  }

  async add(user: AuthUser, input: EducationInput) {
    this.assertMember(user);
    const [existing] = await this.db.select({ n: count() }).from(educations).where(eq(educations.userId, user.id));
    if ((existing?.n ?? 0) >= MAX_ENTRIES) throw new ConflictException(`You can add up to ${MAX_ENTRIES} entries`);
    const [row] = await this.db
      .insert(educations)
      .values({ userId: user.id, ...input })
      .returning(educationColumns);
    return row!;
  }

  async update(user: AuthUser, id: number, input: EducationInput) {
    this.assertMember(user);
    const [row] = await this.db
      .update(educations)
      .set(input)
      .where(and(eq(educations.id, id), eq(educations.userId, user.id)))
      .returning(educationColumns);
    if (!row) throw new NotFoundException('Entry not found');
    return row;
  }

  async remove(user: AuthUser, id: number) {
    const [row] = await this.db
      .delete(educations)
      .where(and(eq(educations.id, id), eq(educations.userId, user.id)))
      .returning({ id: educations.id });
    if (!row) throw new NotFoundException('Entry not found');
  }

  private assertMember(user: AuthUser) {
    if (user.role !== 'member') throw new ForbiddenException('Staff accounts have no education');
  }
}
