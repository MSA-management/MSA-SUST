import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, count, desc, eq, isNotNull, or, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import { posts, users } from '../db/schema.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { ImageUploadService } from '../uploads/image-upload.service.js';
import type { AuthUser } from '../users/user.types.js';

export const postTypeSchema = z.enum(['achievement', 'blog']);
export type PostType = z.infer<typeof postTypeSchema>;

export const postInputSchema = z.object({
  title: z.string().trim().min(3).max(150),
  body: z.string().trim().min(1).max(20_000), // plain text with paragraph breaks
  imageUrl: z.url().max(500).nullable().default(null),
  audience: z.enum(['public', 'members']).default('public'),
});
export type PostInput = z.infer<typeof postInputSchema>;

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type PostRow = typeof posts.$inferSelect;
type PendingEdit = { data: PostInput; submittedAt: string };

export const POSTS_PAGE_SIZE = 12;
const LABEL: Record<PostType, string> = { achievement: 'Achievement', blog: 'Blog' };
const isStaff = (u: AuthUser | null) => u?.role === 'moderator' || u?.role === 'admin';

const author = { id: users.id, fullName: users.fullName, username: users.username, photoUrl: users.photoUrl };

/**
 * Achievements and blogs (plan.md, Modules 6 and 7). A member's post is Pending until a
 * moderator approves or rejects it (optional feedback). Editing an approved post keeps the
 * approved version live until the edit is approved. Moderators' and admins' own posts are
 * approved automatically, and still audit-logged.
 */
@Injectable()
export class PostsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly images: ImageUploadService,
  ) {}

  /** Approved posts, newest first. Members-audience posts only for signed-in viewers. */
  async list(type: PostType, page: number, viewer: AuthUser | null) {
    const conditions: SQL[] = [eq(posts.type, type), eq(posts.status, 'approved')];
    if (!viewer) conditions.push(eq(posts.audience, 'public'));
    const where = and(...conditions);
    const [items, [total]] = await Promise.all([
      this.db
        .select({
          id: posts.id,
          title: posts.title,
          excerpt: posts.body,
          imageUrl: posts.imageUrl,
          audience: posts.audience,
          createdAt: posts.createdAt,
          author,
        })
        .from(posts)
        .innerJoin(users, eq(users.id, posts.authorId))
        .where(where)
        .orderBy(desc(posts.createdAt))
        .limit(POSTS_PAGE_SIZE)
        .offset((page - 1) * POSTS_PAGE_SIZE),
      this.db.select({ n: count() }).from(posts).where(where),
    ]);
    return {
      page,
      pageSize: POSTS_PAGE_SIZE,
      total: total?.n ?? 0,
      items: items.map((p) => ({ ...p, excerpt: p.excerpt.slice(0, 220) })),
    };
  }

  async get(id: number, viewer: AuthUser | null) {
    const [row] = await this.db
      .select({ post: posts, author })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.authorId))
      .where(eq(posts.id, id));
    if (!row) throw new NotFoundException('Post not found');
    const { post } = row;
    const isAuthor = viewer?.id === post.authorId;
    const visible =
      isAuthor ||
      isStaff(viewer) ||
      (post.status === 'approved' && (post.audience === 'public' || viewer !== null));
    if (!visible) throw new NotFoundException('Post not found');

    const { pendingRevision, ...rest } = post;
    return {
      ...rest,
      // Feedback and pending edits are for the author and moderators only.
      feedback: isAuthor || isStaff(viewer) ? post.feedback : null,
      pendingEdit: isAuthor || isStaff(viewer) ? (pendingRevision as PendingEdit | null) : null,
      author: row.author,
      canEdit: isAuthor,
    };
  }

  /** "My posts": everything the viewer wrote, any status, with feedback. */
  mine(viewer: AuthUser) {
    return this.db
      .select({
        id: posts.id,
        type: posts.type,
        title: posts.title,
        status: posts.status,
        feedback: posts.feedback,
        audience: posts.audience,
        hasPendingEdit: isNotNull(posts.pendingRevision),
        createdAt: posts.createdAt,
        updatedAt: posts.updatedAt,
      })
      .from(posts)
      .where(eq(posts.authorId, viewer.id))
      .orderBy(desc(posts.updatedAt));
  }

  /** Moderator review queue: new posts and edits of approved posts. */
  reviewQueue() {
    return this.db
      .select({
        id: posts.id,
        type: posts.type,
        title: posts.title,
        status: posts.status,
        hasPendingEdit: isNotNull(posts.pendingRevision),
        updatedAt: posts.updatedAt,
        author,
      })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.authorId))
      .where(or(eq(posts.status, 'pending'), and(eq(posts.status, 'approved'), isNotNull(posts.pendingRevision))))
      .orderBy(posts.updatedAt);
  }

  async create(actor: AuthUser, type: PostType, input: PostInput) {
    this.checkImage(input);
    const autoApprove = isStaff(actor);
    return this.db.transaction(async (tx) => {
      const [post] = await tx
        .insert(posts)
        .values({
          ...input,
          type,
          authorId: actor.id,
          status: autoApprove ? 'approved' : 'pending',
          reviewedBy: autoApprove ? actor.id : null,
        })
        .returning();
      await this.audit.record(tx, {
        actorId: actor.id,
        action: autoApprove ? 'post.auto_approve' : 'post.create',
        targetType: 'post',
        targetId: post!.id,
        summary: `${autoApprove ? 'Published' : 'Submitted'} ${LABEL[type].toLowerCase()} "${input.title}"`,
        after: input,
      });
      if (!autoApprove) await this.notifyModerators(tx, actor, type, input.title);
      return { id: post!.id, status: post!.status };
    });
  }

  async update(actor: AuthUser, id: number, input: PostInput) {
    this.checkImage(input);
    return this.db.transaction(async (tx) => {
      const post = await this.lockOwn(tx, id, actor);
      if (post.status === 'removed') throw new ConflictException('This post was removed by a moderator');
      const autoApprove = isStaff(actor);

      if (post.status === 'approved' && !autoApprove) {
        const edit: PendingEdit = { data: input, submittedAt: new Date().toISOString() };
        await tx.update(posts).set({ pendingRevision: edit, feedback: null }).where(eq(posts.id, id));
      } else {
        await tx
          .update(posts)
          .set({ ...input, status: autoApprove ? 'approved' : 'pending', pendingRevision: null, feedback: null })
          .where(eq(posts.id, id));
      }
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'post.edit',
        targetType: 'post',
        targetId: id,
        summary: `Edited ${LABEL[post.type].toLowerCase()} "${input.title}"`,
        before: { title: post.title, body: post.body, imageUrl: post.imageUrl, audience: post.audience },
        after: input,
      });
      if (!autoApprove) await this.notifyModerators(tx, actor, post.type, input.title);
      return { id, status: autoApprove ? 'approved' : post.status === 'approved' ? 'approved' : 'pending' };
    });
  }

  /** Authors delete their own posts. */
  async deleteOwn(actor: AuthUser, id: number) {
    await this.db.transaction(async (tx) => {
      const post = await this.lockOwn(tx, id, actor);
      await tx.delete(posts).where(eq(posts.id, id));
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'post.delete',
        targetType: 'post',
        targetId: id,
        summary: `Deleted own ${LABEL[post.type].toLowerCase()} "${post.title}"`,
        before: { title: post.title, status: post.status },
      });
    });
  }

  /**
   * A moderator deletes any achievement or blog for good (any status). The author is told why,
   * if a reason is given. The audit log keeps the title and author.
   */
  async deleteByModerator(actor: AuthUser, id: number, reason: string | null) {
    await this.db.transaction(async (tx) => {
      const [post] = await tx.select().from(posts).where(eq(posts.id, id)).for('update');
      if (!post) throw new NotFoundException('Post not found');
      const [author] = await tx.select({ username: users.username }).from(users).where(eq(users.id, post.authorId));
      await tx.delete(posts).where(eq(posts.id, id));
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'post.delete',
        targetType: 'post',
        targetId: id,
        summary: `Deleted ${LABEL[post.type].toLowerCase()} "${post.title}" by @${author?.username ?? 'unknown'}${reason ? ` (${reason})` : ''}`,
        before: { title: post.title, status: post.status, authorId: post.authorId },
      });
      if (post.authorId !== actor.id) {
        await this.notifications.notifyUsers(tx, [post.authorId], {
          type: 'post.removed',
          title: `${LABEL[post.type]} deleted by a moderator`,
          body: reason ? `"${post.title}": ${reason}` : `"${post.title}"`,
        });
      }
    });
  }

  async decide(actor: AuthUser, id: number, decision: 'approve' | 'reject', feedback: string | null) {
    return this.db.transaction(async (tx) => {
      const [post] = await tx.select().from(posts).where(eq(posts.id, id)).for('update');
      if (!post) throw new NotFoundException('Post not found');
      const edit = post.pendingRevision as PendingEdit | null;

      let changes: Partial<PostRow>;
      if (post.status === 'pending') {
        changes = { status: decision === 'approve' ? 'approved' : 'rejected', feedback };
      } else if (post.status === 'approved' && edit) {
        // Approving an edit replaces the live version; rejecting keeps it.
        changes = decision === 'approve' ? { ...edit.data, pendingRevision: null, feedback } : { pendingRevision: null, feedback };
      } else {
        throw new ConflictException('Nothing to review on this post');
      }
      await tx
        .update(posts)
        .set({ ...changes, reviewedBy: actor.id })
        .where(eq(posts.id, id));

      const what = `${LABEL[post.type].toLowerCase()} "${post.title}"`;
      await this.audit.record(tx, {
        actorId: actor.id,
        action: `post.${decision}`,
        targetType: 'post',
        targetId: id,
        summary: `${decision === 'approve' ? 'Approved' : 'Rejected'} ${edit ? 'the edit of ' : ''}${what}`,
        before: { status: post.status, pendingEdit: edit?.data ?? null },
        after: { ...changes, feedback },
      });
      if (post.authorId !== actor.id) {
        await this.notifications.notifyUsers(tx, [post.authorId], {
          type: `post.${decision === 'approve' ? 'approved' : 'rejected'}`,
          title: `${LABEL[post.type]} ${decision === 'approve' ? 'approved' : 'not approved'}`,
          body: feedback ? `"${post.title}": ${feedback}` : `"${post.title}"`,
          link: `/posts/${id}`,
        });
      }
      return { id, status: changes.status ?? post.status };
    });
  }

  // ---------- Helpers ----------

  private checkImage(input: PostInput) {
    if (input.imageUrl) this.images.assertOwnUrl('post', input.imageUrl, 'imageUrl');
  }

  /** The viewer's own post, locked. Someone else's is simply not found. */
  private async lockOwn(tx: Tx, id: number, actor: AuthUser) {
    const [post] = await tx
      .select()
      .from(posts)
      .where(and(eq(posts.id, id), eq(posts.authorId, actor.id)))
      .for('update');
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  private notifyModerators(tx: Tx, actor: AuthUser, type: PostType, title: string) {
    return this.notifications.notifyRoles(tx, ['moderator'], {
      type: 'post.submitted',
      title: `${LABEL[type]} to review`,
      body: `${actor.fullName}: "${title}"`,
      link: '/manage/posts',
    });
  }
}

