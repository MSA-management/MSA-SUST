import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { departments, upazilas } from '../db/schema.js';
import { COUNTRIES, DEGREES } from './countries.js';
import { SESSIONS } from './sessions.js';

/** Admin-managed dropdown lists (departments, upazilas). */
@Injectable()
export class ListsService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async activeLists() {
    const [deps, upas] = await Promise.all([
      this.db
        .select({ id: departments.id, name: departments.name })
        .from(departments)
        .where(eq(departments.active, true))
        .orderBy(asc(departments.name)),
      this.db
        .select({ id: upazilas.id, name: upazilas.name })
        .from(upazilas)
        .where(eq(upazilas.active, true))
        .orderBy(asc(upazilas.name)),
    ]);
    return { departments: deps, upazilas: upas, sessions: SESSIONS, countries: COUNTRIES, degrees: DEGREES };
  }

  /** Checks the given ids are active list entries. An id left out (undefined) is not checked. */
  async assertActive(departmentId: number | undefined, upazilaId: number | undefined) {
    const [dep] =
      departmentId === undefined
        ? [{ id: 0 }]
        : await this.db
            .select({ id: departments.id })
            .from(departments)
            .where(and(eq(departments.id, departmentId), eq(departments.active, true)));
    const [upa] =
      upazilaId === undefined
        ? [{ id: 0 }]
        : await this.db
            .select({ id: upazilas.id })
            .from(upazilas)
            .where(and(eq(upazilas.id, upazilaId), eq(upazilas.active, true)));
    const errors: string[] = [];
    if (!dep) errors.push('departmentId: Unknown department');
    if (!upa) errors.push('upazilaId: Unknown upazila');
    if (errors.length) throw new BadRequestException(errors);
  }
}
