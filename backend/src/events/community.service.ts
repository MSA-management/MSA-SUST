import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, avg, count, desc, eq } from 'drizzle-orm';
import { AuditService } from '../audit/audit.service.js';
import type { Database } from '../db/database.js';
import {
  eventComments,
  eventFeedback,
  eventRegistrations,
  events,
  eventVolunteers,
  users,
} from '../db/schema.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { ImageUploadService } from '../uploads/image-upload.service.js';
import type { AuthUser } from '../users/user.types.js';
import type { CommentInput, FeedbackInput, RecapInput } from './events.schemas.js';
import { EventsService } from './events.service.js';

const isStaff = (user: AuthUser | null) => user?.role === 'moderator' || user?.role === 'admin';

/**
 * The interactive side of an event page:
 * - Discussion: signed-in people ask questions or comment; anyone signed in can reply (one
 *   level). Authors delete their own; moderators delete any. Replies from staff and the
 *   organising team are marked "Organiser".
 * - Feedback: confirmed registrants rate the event (1-5, optional comment) once it has ended;
 *   they can change it. Everyone sees the average; only staff read the comments.
 * - Recap: moderators write a short recap with up to 10 photos after the event ends.
 */
@Injectable()
export class CommunityService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly eventsService: EventsService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly images: ImageUploadService,
  ) {}

  // ---------- Discussion ----------

  /** Questions (newest first) with their replies (oldest first). Signed-in viewers only. */
  async comments(viewer: AuthUser, eventId: number) {
    await this.visibleEvent(eventId, viewer);
    const [rows, team] = await Promise.all([
      this.db
        .select({
          id: eventComments.id,
          parentId: eventComments.parentId,
          body: eventComments.body,
          createdAt: eventComments.createdAt,
          author: {
            id: users.id,
            fullName: users.fullName,
            username: users.username,
            photoUrl: users.photoUrl,
            role: users.role,
          },
        })
        .from(eventComments)
        .innerJoin(users, eq(users.id, eventComments.userId))
        .where(eq(eventComments.eventId, eventId))
        .orderBy(asc(eventComments.createdAt)),
      this.db
        .select({ userId: eventVolunteers.userId })
        .from(eventVolunteers)
        .where(and(eq(eventVolunteers.eventId, eventId), eq(eventVolunteers.status, 'approved'))),
    ]);
    const organisers = new Set(team.map((t) => t.userId));

    const shape = (r: (typeof rows)[number]) => {
      const { role, ...author } = r.author;
      return {
        id: r.id,
        body: r.body,
        createdAt: r.createdAt,
        // Staff accounts are not member profiles: show no username link for them.
        author: role === 'member' ? author : { ...author, username: null },
        organiser: role !== 'member' || organisers.has(r.author.id),
        canDelete: viewer.id === r.author.id || viewer.role === 'moderator',
      };
    };
    return rows
      .filter((r) => r.parentId === null)
      .reverse()
      .map((q) => ({ ...shape(q), replies: rows.filter((r) => r.parentId === q.id).map(shape) }));
  }

  async addComment(user: AuthUser, eventId: number, input: CommentInput) {
    return this.db.transaction(async (tx) => {
      const event = await this.visibleEvent(eventId, user, tx);
      if (event.status !== 'published') throw new ConflictException('This event is closed for discussion');

      let notify: number[] = [];
      if (input.parentId) {
        const [parent] = await tx
          .select({ userId: eventComments.userId, parentId: eventComments.parentId })
          .from(eventComments)
          .where(and(eq(eventComments.id, input.parentId), eq(eventComments.eventId, eventId)));
        if (!parent || parent.parentId !== null) {
          throw new BadRequestException(['parentId: Reply to a question on this event']);
        }
        notify = [parent.userId];
      } else {
        notify = [event.createdBy]; // the organising moderator hears about new questions
      }

      const [row] = await tx
        .insert(eventComments)
        .values({ eventId, userId: user.id, parentId: input.parentId, body: input.body })
        .returning({ id: eventComments.id });
      await this.notifications.notifyUsers(
        tx,
        notify.filter((id) => id !== user.id),
        {
          type: input.parentId ? 'event.reply' : 'event.question',
          title: input.parentId ? `${user.fullName} replied` : `New question on ${event.title}`,
          body: input.body.length > 140 ? `${input.body.slice(0, 137)}...` : input.body,
          link: `/events/${eventId}#discussion`,
        },
      );
      return row!;
    });
  }

  /** Authors delete their own; moderators delete any (replies go with a question). */
  async removeComment(user: AuthUser, eventId: number, commentId: number) {
    await this.db.transaction(async (tx) => {
      const [comment] = await tx
        .select()
        .from(eventComments)
        .where(and(eq(eventComments.id, commentId), eq(eventComments.eventId, eventId)));
      if (!comment) throw new NotFoundException('Comment not found');
      const own = comment.userId === user.id;
      if (!own && user.role !== 'moderator') throw new ForbiddenException('You can only delete your own comments');
      await tx.delete(eventComments).where(eq(eventComments.id, commentId));
      if (!own) {
        await this.audit.record(tx, {
          actorId: user.id,
          action: 'event.comment_delete',
          targetType: 'event',
          targetId: eventId,
          summary: `Deleted a comment on event #${eventId}`,
          before: comment,
        });
      }
    });
  }

  // ---------- Feedback ----------

  /**
   * Average rating for everyone. The viewer's own feedback and whether they may give it.
   * Staff also get every comment.
   */
  async feedback(eventId: number, viewer: AuthUser | null) {
    const event = await this.visibleEvent(eventId, viewer);
    const [summary] = await this.db
      .select({ count: count(), average: avg(eventFeedback.rating) })
      .from(eventFeedback)
      .where(eq(eventFeedback.eventId, eventId));
    const distribution = await this.db
      .select({ rating: eventFeedback.rating, n: count() })
      .from(eventFeedback)
      .where(eq(eventFeedback.eventId, eventId))
      .groupBy(eventFeedback.rating);

    const mine = viewer
      ? await this.db
          .select({ rating: eventFeedback.rating, comment: eventFeedback.comment })
          .from(eventFeedback)
          .where(and(eq(eventFeedback.eventId, eventId), eq(eventFeedback.userId, viewer.id)))
          .then((r) => r[0] ?? null)
      : null;

    const entries = isStaff(viewer)
      ? await this.db
          .select({
            rating: eventFeedback.rating,
            comment: eventFeedback.comment,
            updatedAt: eventFeedback.updatedAt,
            fullName: users.fullName,
          })
          .from(eventFeedback)
          .innerJoin(users, eq(users.id, eventFeedback.userId))
          .where(eq(eventFeedback.eventId, eventId))
          .orderBy(desc(eventFeedback.updatedAt))
      : null;

    return {
      count: summary?.count ?? 0,
      average: summary?.average ? Math.round(Number(summary.average) * 10) / 10 : null,
      distribution: [1, 2, 3, 4, 5].map((rating) => ({
        rating,
        n: distribution.find((d) => d.rating === rating)?.n ?? 0,
      })),
      canGive: viewer ? await this.canGiveFeedback(event, viewer.id) : false,
      mine,
      entries,
    };
  }

  async giveFeedback(user: AuthUser, eventId: number, input: FeedbackInput) {
    const event = await this.visibleEvent(eventId, user);
    if (!(await this.canGiveFeedback(event, user.id))) {
      throw new ForbiddenException('Feedback opens for confirmed attendees once the event has ended');
    }
    const [row] = await this.db
      .insert(eventFeedback)
      .values({ eventId, userId: user.id, ...input })
      .onConflictDoUpdate({
        target: [eventFeedback.eventId, eventFeedback.userId],
        set: { rating: input.rating, comment: input.comment, updatedAt: new Date() },
      })
      .returning({ rating: eventFeedback.rating, comment: eventFeedback.comment });
    return row!;
  }

  private async canGiveFeedback(event: typeof events.$inferSelect, userId: number) {
    if (event.status !== 'published' || event.endsAt > new Date()) return false;
    const [registration] = await this.db
      .select({ id: eventRegistrations.id })
      .from(eventRegistrations)
      .where(
        and(
          eq(eventRegistrations.eventId, event.id),
          eq(eventRegistrations.userId, userId),
          eq(eventRegistrations.status, 'confirmed'),
        ),
      );
    return !!registration;
  }

  // ---------- Recap ----------

  async saveRecap(actor: AuthUser, eventId: number, input: RecapInput) {
    input.photos.forEach((url, i) => this.images.assertOwnUrl('event', url, `photos.${i}`));
    return this.db.transaction(async (tx) => {
      const event = await this.eventsService.lock(tx, eventId);
      if (event.status !== 'published' || event.endsAt > new Date()) {
        throw new ConflictException('A recap can be written once the event has ended');
      }
      await tx
        .update(events)
        .set({ recap: input.recap, recapPhotos: input.photos })
        .where(eq(events.id, eventId));
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'event.recap',
        targetType: 'event',
        targetId: eventId,
        summary: `Updated the recap of "${event.title}" (${input.photos.length} photo${input.photos.length === 1 ? '' : 's'})`,
        before: { recap: event.recap, photos: event.recapPhotos },
        after: input,
      });
      return { recap: input.recap, recapPhotos: input.photos };
    });
  }

  // ---------- Helpers ----------

  /** The event if this viewer may see it (published/cancelled, or any for staff). */
  private async visibleEvent(eventId: number, viewer: AuthUser | null, tx: Pick<Database, 'select'> = this.db) {
    const [event] = await tx.select().from(events).where(eq(events.id, eventId));
    if (!event || (!isStaff(viewer) && !['published', 'cancelled'].includes(event.status))) {
      throw new NotFoundException('Event not found');
    }
    return event;
  }
}
