import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, eq, exists, ilike, inArray, isNotNull, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { advisors, departments, educations, upazilas, users } from '../db/schema.js';
import { educationColumns, educationOrder } from '../profile/education.service.js';
import { SESSIONS } from '../lists/sessions.js';
import { placeTerms } from './place-search.js';
import type { AuthUser } from '../users/user.types.js';

export const PAGE_SIZE = 20;

export type DirectoryQuery = {
  search?: string | undefined; // name or profession
  place?: string | undefined; // an institution in their education, or their country
  session?: string | undefined;
  departmentId?: number | undefined;
  upazilaId?: number | undefined;
  page: number;
};

type Visibility = 'public' | 'members' | 'hidden';

/** Whether a viewer may see a field with this visibility. The owner always sees their own. */
export function canSee(visibility: Visibility, viewer: AuthUser | null, ownerId: number) {
  if (viewer?.id === ownerId) return true;
  if (visibility === 'public') return true;
  if (visibility === 'members') return viewer !== null;
  return false;
}

/** Advisor > Alumni > none (plan.md, Module 4). */
const tagOf = (isAdvisor: boolean, isGraduated: boolean) =>
  isAdvisor ? 'advisor' : isGraduated ? 'alumni' : null;

/** Words people use for advisors: searching one of them (or its start, e.g. "teach") lists every advisor. */
const ADVISOR_WORDS = ['teacher', 'advisor', 'adviser', 'faculty', 'lecturer', 'professor'];

export function isAdvisorWord(search: string) {
  const text = search.trim().toLowerCase();
  return (
    text.length >= 3 && ADVISOR_WORDS.some((word) => word.startsWith(text) || text.includes(word))
  );
}

/**
 * The public member directory. Field visibility is decided here, on the server: fields the
 * viewer may not see are removed before the response leaves (plan.md, Module 4).
 */
@Injectable()
export class DirectoryService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async list(q: DirectoryQuery, viewer: AuthUser | null = null) {
    // Staff accounts (moderators, admins) are not members and never appear here.
    const conditions: SQL[] = [
      eq(users.status, 'active'),
      eq(users.role, 'member'),
      eq(users.listedInDirectory, true),
      // Advisors are shown only in the advisors section, not again in the member list.
      isNull(advisors.id),
    ];
    if (q.search) {
      const like = likePattern(q.search);
      conditions.push(or(ilike(users.fullName, like), ilike(users.profession, like))!);
    }
    const { contains, words } = placeTerms(q.place ?? '');
    if (contains.length) {
      // Education text is matched with dots removed, so "U.S.A" in an institution matches "usa".
      const educationMatch = [educations.institution, educations.subject].flatMap((col) => {
        const text = sql`replace(${col}, '.', '')`;
        return [
          ...contains.map((t) => sql`${text} ilike ${likePattern(t)}`),
          ...words.map((w) => sql`${text} ~* ${wordPattern(w)}`),
        ];
      });
      // Country follows the address privacy: match it only where this viewer could see it.
      const countryVisible = inArray(users.addressVisibility, viewer ? ['public', 'members'] : ['public']);
      conditions.push(
        or(
          exists(
            this.db
              .select({ one: sql`1` })
              .from(educations)
              .where(and(eq(educations.userId, users.id), or(...educationMatch))),
          ),
          and(or(...contains.map((t) => ilike(users.country, likePattern(t))))!, countryVisible),
        )!,
      );
    }
    if (q.session) conditions.push(eq(users.session, q.session));
    if (q.departmentId) conditions.push(eq(users.departmentId, q.departmentId));
    if (q.upazilaId) conditions.push(eq(users.upazilaId, q.upazilaId));
    const where = and(...conditions);

    const [rows, [total]] = await Promise.all([
      this.db
        .select({
          username: users.username,
          fullName: users.fullName,
          photoUrl: users.photoUrl,
          session: users.session,
          department: departments.name,
          profession: users.profession,
          isGraduated: users.isGraduated,
        })
        .from(users)
        .innerJoin(departments, eq(departments.id, users.departmentId))
        .leftJoin(advisors, eq(advisors.userId, users.id))
        .where(where)
        .orderBy(asc(users.fullName), asc(users.id))
        .limit(PAGE_SIZE)
        .offset((q.page - 1) * PAGE_SIZE),
      this.db
        .select({ n: count() })
        .from(users)
        .innerJoin(departments, eq(departments.id, users.departmentId))
        .leftJoin(advisors, eq(advisors.userId, users.id))
        .where(where),
    ]);

    return {
      page: q.page,
      pageSize: PAGE_SIZE,
      total: total?.n ?? 0,
      items: rows.map(({ isGraduated, ...r }) => ({ ...r, tag: isGraduated ? ('alumni' as const) : null })),
    };
  }

  /** Every session (newest first) for the filter dropdown, so the list has no gaps. */
  sessions() {
    return SESSIONS;
  }

  /**
   * Every advisor, for the advisors section of the directory: teachers with a member account
   * (linked to their profile, unless they left the directory) and teachers without a login.
   * `search` matches name, post or the linked member's profession; words like "teacher" match all.
   */
  async advisorsList(viewer: AuthUser | null, search?: string) {
    let where: SQL | undefined;
    if (search && !isAdvisorWord(search)) {
      const like = likePattern(search);
      where = or(
        ilike(advisors.name, like),
        ilike(users.fullName, like),
        ilike(advisors.post, like),
        ilike(users.profession, like),
      );
    }
    const rows = await this.db
      .select({
        id: advisors.id,
        name: advisors.name,
        post: advisors.post,
        advisorPhoto: advisors.photoUrl,
        email: advisors.email,
        phone: advisors.phone,
        department: departments.name,
        username: users.username,
        userPhoto: users.photoUrl,
        userName: users.fullName,
        listed: users.listedInDirectory,
        status: users.status,
      })
      .from(advisors)
      .leftJoin(departments, eq(departments.id, advisors.departmentId))
      .leftJoin(users, eq(users.id, advisors.userId))
      .where(where)
      // The Chief Adviser first, then by name.
      .orderBy(sql`${advisors.post} ilike 'chief%' desc`, asc(advisors.name));
    return rows
      .filter((r) => r.username === null || r.status === 'active')
      .map((r) => ({
        id: r.id,
        name: r.userName ?? r.name,
        post: r.post,
        photoUrl: r.userPhoto ?? r.advisorPhoto,
        department: r.department,
        username: r.username !== null && r.listed ? r.username : null,
        // Contact entered by an admin, like committee contacts: signed-in viewers only.
        email: viewer ? r.email : null,
        phone: viewer ? r.phone : null,
      }));
  }

  /** One profile, with each private field removed unless the viewer may see it. */
  async profile(username: string, viewer: AuthUser | null) {
    const [row] = await this.db
      .select({
        id: users.id,
        username: users.username,
        fullName: users.fullName,
        photoUrl: users.photoUrl,
        session: users.session,
        department: departments.name,
        upazila: upazilas.name,
        bio: users.bio,
        profession: users.profession,
        isGraduated: users.isGraduated,
        listedInDirectory: users.listedInDirectory,
        email: users.email,
        address: users.address,
        country: users.country,
        phone: users.phone,
        facebookUrl: users.facebookUrl,
        linkedinUrl: users.linkedinUrl,
        emailVisibility: users.emailVisibility,
        addressVisibility: users.addressVisibility,
        phoneVisibility: users.phoneVisibility,
        facebookVisibility: users.facebookVisibility,
        linkedinVisibility: users.linkedinVisibility,
        advisorPost: advisors.post,
      })
      .from(users)
      .innerJoin(departments, eq(departments.id, users.departmentId))
      .leftJoin(upazilas, eq(upazilas.id, users.upazilaId)) // upazila is optional
      .leftJoin(advisors, eq(advisors.userId, users.id))
      .where(
        and(
          sql`lower(${users.username}) = ${username.toLowerCase()}`,
          eq(users.status, 'active'),
          eq(users.role, 'member'),
        ),
      );

    // Opted out of the directory: only the owner can open the page.
    if (!row || (!row.listedInDirectory && viewer?.id !== row.id)) {
      throw new NotFoundException('Member not found');
    }
    const show = (value: string | null, visibility: Visibility) =>
      canSee(visibility, viewer, row.id) ? value : null;
    const education = await this.db
      .select(educationColumns)
      .from(educations)
      .where(eq(educations.userId, row.id))
      .orderBy(...educationOrder);

    return {
      username: row.username,
      fullName: row.fullName,
      photoUrl: row.photoUrl,
      session: row.session,
      department: row.department,
      upazila: row.upazila,
      bio: row.bio,
      profession: row.profession,
      tag: tagOf(row.advisorPost !== null, row.isGraduated),
      advisorPost: row.advisorPost,
      email: show(row.email, row.emailVisibility),
      address: show(row.address, row.addressVisibility),
      country: show(row.country, row.addressVisibility),
      education: education.map(({ id: _id, ...e }) => e),
      phone: show(row.phone, row.phoneVisibility),
      facebookUrl: show(row.facebookUrl, row.facebookVisibility),
      linkedinUrl: show(row.linkedinUrl, row.linkedinVisibility),
      isOwnProfile: viewer?.id === row.id,
    };
  }
}

/** `%text%` for ILIKE, with the wildcard characters in the text escaped. */
const likePattern = (text: string) => `%${text.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;

/** Whole-word regex for Postgres `~*` (\m and \M are word boundaries), special characters escaped. */
const wordPattern = (word: string) => `\\m${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\M`;
