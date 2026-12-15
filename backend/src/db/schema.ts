import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

/*
 * Database schema for the Mymensingh Student Association app (see plan.md, "Data model").
 *
 * Approval pattern: rows that need admin/moderator approval keep their live values in
 * normal columns plus a `status`. An edit to an already-live row is stored in
 * `pendingRevision` (a JSON snapshot) and copied over only when it is approved.
 */

// ---------- Shared helpers ----------

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ---------- Enums ----------

export const roleEnum = pgEnum('role', ['member', 'moderator', 'admin']);
export const userStatusEnum = pgEnum('user_status', ['active', 'suspended', 'deleted']);
export const visibilityEnum = pgEnum('visibility', ['public', 'members', 'hidden']);
export const themeEnum = pgEnum('theme', ['light', 'dark', 'system']);

export const eventStatusEnum = pgEnum('event_status', [
  'pending',
  'published',
  'rejected',
  'cancelled',
]);
export const registrationStatusEnum = pgEnum('registration_status', [
  'pending',
  'confirmed',
  'rejected',
  'cancelled',
]);
export const approvalStatusEnum = pgEnum('approval_status', ['pending', 'approved', 'rejected']);

export const postTypeEnum = pgEnum('post_type', ['achievement', 'blog']);
export const audienceEnum = pgEnum('audience', ['public', 'members']);
export const postStatusEnum = pgEnum('post_status', ['pending', 'approved', 'rejected', 'removed']);

/** Kind of event; decides the suggested team segments and, for sports, the teams and fixtures. */
export const eventTypeEnum = pgEnum('event_type', ['food', 'cultural', 'sports', 'tour', 'seminar', 'other']);
export const budgetTypeEnum = pgEnum('budget_type', ['income', 'expense']);
export const notificationChannelEnum = pgEnum('notification_channel', ['in_app']);

// ---------- Admin-managed lists ----------

export const departments = pgTable('department', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  active: boolean('active').notNull().default(true),
});

export const upazilas = pgTable('upazila', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  active: boolean('active').notNull().default(true),
});

/** Committee post names (President, Secretary, ...) shown in the committee form dropdown. */
export const committeePosts = pgTable('committee_post', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  rank: integer('rank').notNull().default(0),
  active: boolean('active').notNull().default(true),
});

// ---------- Users ----------

export const users = pgTable(
  'user',
  {
    id: serial('id').primaryKey(),
    username: text('username').notNull(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    fullName: text('full_name').notNull(),
    role: roleEnum('role').notNull().default('member'),
    status: userStatusEnum('status').notNull().default('active'),
    mustChangePassword: boolean('must_change_password').notNull().default(false),

    // Member details: required at sign-up, empty for staff accounts (moderators/admins created
    // by an admin with just email and password).
    session: text('session'), // academic session, e.g. "2019-20"
    departmentId: integer('department_id').references(() => departments.id),
    upazilaId: integer('upazila_id').references(() => upazilas.id),
    isGraduated: boolean('is_graduated').notNull().default(false),

    photoUrl: text('photo_url'),
    bio: text('bio'),
    profession: text('profession'),
    address: text('address'),
    country: text('country'), // present address country (from COUNTRIES); same privacy as address
    phone: text('phone'), // Bangladeshi mobile "01XXXXXXXXX" or international E.164 "+4915123456789"
    facebookUrl: text('facebook_url'),
    linkedinUrl: text('linkedin_url'),

    emailVisibility: visibilityEnum('email_visibility').notNull().default('members'),
    addressVisibility: visibilityEnum('address_visibility').notNull().default('members'),
    phoneVisibility: visibilityEnum('phone_visibility').notNull().default('members'),
    facebookVisibility: visibilityEnum('facebook_visibility').notNull().default('members'),
    linkedinVisibility: visibilityEnum('linkedin_visibility').notNull().default('members'),
    listedInDirectory: boolean('listed_in_directory').notNull().default(true),

    theme: themeEnum('theme').notNull().default('light'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Case-insensitive uniqueness: "Rahim" and "rahim" are the same account.
    uniqueIndex('user_username_lower_idx').on(sql`lower(${t.username})`),
    uniqueIndex('user_email_lower_idx').on(sql`lower(${t.email})`),
    index('user_status_idx').on(t.status),
    index('user_department_idx').on(t.departmentId),
    index('user_upazila_idx').on(t.upazilaId),
  ],
);

/**
 * A member's education, like Facebook's: institution, degree (from DEGREES), optional subject
 * and years. Shown on the profile to everyone who can open it; searchable in the directory.
 */
export const educations = pgTable(
  'education',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    institution: text('institution').notNull(),
    degree: text('degree').notNull(),
    subject: text('subject'),
    startYear: integer('start_year'),
    endYear: integer('end_year'), // null = still studying (or not given)
    createdAt: createdAt(),
  },
  (t) => [
    index('education_user_idx').on(t.userId),
    check('education_years_order', sql`${t.startYear} is null or ${t.endYear} is null or ${t.endYear} >= ${t.startYear}`),
  ],
);

export const resetRequestStatusEnum = pgEnum('reset_request_status', ['open', 'done', 'dismissed']);

/**
 * "Forgot password" requests. Staff never reset a password unprompted: a member asks from the
 * sign-in page, then a moderator/admin issues a temporary password and passes it on privately.
 */
export const passwordResetRequests = pgTable(
  'password_reset_request',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    contact: text('contact'), // how to reach them with the new password (phone, Facebook...)
    message: text('message'),
    status: resetRequestStatusEnum('status').notNull().default('open'),
    handledBy: integer('handled_by').references(() => users.id),
    handledAt: timestamp('handled_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    // At most one open request per account; asking again just updates it.
    uniqueIndex('reset_request_open_idx').on(t.userId).where(sql`${t.status} = 'open'`),
  ],
);

/**
 * Login sessions (httpOnly cookie). `id` is the SHA-256 of the cookie token; the token
 * itself is never stored. Managed by @nestjs/authentication through SessionsStore.
 */
export const sessions = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    lastActiveAt: timestamp('last_active_at', { withTimezone: true }).notNull(),
    mfa: text('mfa'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  },
  (t) => [index('session_user_idx').on(t.userId), index('session_expires_idx').on(t.expiresAt)],
);

/** Teachers. May be linked to a user account, or exist without a login. */
export const advisors = pgTable('advisor', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  departmentId: integer('department_id').references(() => departments.id),
  post: text('post').notNull(), // Lecturer, Professor, ...
  photoUrl: text('photo_url'),
  // Optional contact for teachers without a login; shown to signed-in viewers only.
  email: text('email'),
  phone: text('phone'),
  userId: integer('user_id')
    .unique()
    .references(() => users.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
});

// ---------- Events ----------

export const events = pgTable(
  'event',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    type: eventTypeEnum('type').notNull().default('other'),
    description: text('description').notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    venue: text('venue').notNull(),
    coverUrl: text('cover_url'),
    capacity: integer('capacity'), // null = unlimited
    fee: integer('fee'), // whole taka; null = free
    registrationDeadline: timestamp('registration_deadline', { withTimezone: true }),
    // Set when a moderator closes registration by hand (any time); null = follows the deadline.
    registrationClosedAt: timestamp('registration_closed_at', { withTimezone: true }),

    status: eventStatusEnum('status').notNull().default('pending'),
    rejectionReason: text('rejection_reason'),
    pendingRevision: jsonb('pending_revision'),
    reminderSentAt: timestamp('reminder_sent_at', { withTimezone: true }), // 24h reminder sent once
    feedbackRequestedAt: timestamp('feedback_requested_at', { withTimezone: true }), // asked once

    // Recap written by moderators after the event ends (no approval needed).
    recap: text('recap'),
    recapPhotos: jsonb('recap_photos').$type<string[]>().notNull().default([]),

    createdBy: integer('created_by')
      .notNull()
      .references(() => users.id),
    approvedBy: integer('approved_by').references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('event_status_starts_idx').on(t.status, t.startsAt),
    check('event_time_order', sql`${t.endsAt} > ${t.startsAt}`),
    check('event_capacity_positive', sql`${t.capacity} is null or ${t.capacity} > 0`),
    check('event_fee_positive', sql`${t.fee} is null or ${t.fee} > 0`),
  ],
);

/** MFS accounts (bKash, Nagad, ...) members can pay a paid event's fee to. */
export const eventPaymentAccounts = pgTable('event_payment_account', {
  id: serial('id').primaryKey(),
  eventId: integer('event_id')
    .notNull()
    .references(() => events.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull(),
  accountNumber: text('account_number').notNull(),
});

export const eventRegistrations = pgTable(
  'event_registration',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    status: registrationStatusEnum('status').notNull(),
    paymentAccountId: integer('payment_account_id').references(() => eventPaymentAccounts.id, {
      onDelete: 'set null',
    }),
    transactionId: text('transaction_id'),
    senderAccount: text('sender_account'),
    rejectionReason: text('rejection_reason'),
    attended: boolean('attended').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('event_registration_event_user_idx').on(t.eventId, t.userId),
    index('event_registration_status_idx').on(t.eventId, t.status),
  ],
);

/** Short update notes on an event page (no approval needed). */
export const eventUpdates = pgTable('event_update', {
  id: serial('id').primaryKey(),
  eventId: integer('event_id')
    .notNull()
    .references(() => events.id, { onDelete: 'cascade' }),
  text: text('text').notNull(),
  createdBy: integer('created_by')
    .notNull()
    .references(() => users.id),
  createdAt: createdAt(),
});

/**
 * Organising team of an event, split into segments (Food, Decoration, Registration desk...).
 * `budget` is the expense share the segment may spend (whole taka; null = none set).
 */
export const eventSegments = pgTable(
  'event_segment',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description'),
    budget: integer('budget'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('event_segment_event_name_idx').on(t.eventId, sql`lower(${t.name})`),
    check('event_segment_budget_positive', sql`${t.budget} is null or ${t.budget} >= 0`),
  ],
);

/** A member volunteering in one segment. One segment per member per event. */
export const eventVolunteers = pgTable(
  'event_volunteer',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    segmentId: integer('segment_id')
      .notNull()
      .references(() => eventSegments.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    status: approvalStatusEnum('status').notNull().default('pending'),
    isHead: boolean('is_head').notNull().default(false),
    note: text('note'), // why they want to help (from the member)
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('event_volunteer_event_user_idx').on(t.eventId, t.userId),
    index('event_volunteer_segment_idx').on(t.segmentId),
  ],
);

/** Conveners lead the whole event (several allowed). They manage money and, for sports, fixtures. */
export const eventConveners = pgTable(
  'event_convener',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('event_convener_event_user_idx').on(t.eventId, t.userId)],
);

/** Sports events: the teams players are split into. */
export const eventSportTeams = pgTable(
  'event_sport_team',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    captainId: integer('captain_id').references(() => users.id), // the member whose application made it
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('event_sport_team_event_name_idx').on(t.eventId, sql`lower(${t.name})`)],
);

/**
 * A student asks to enter a team in a sports event. A convener approves (the team is created, the
 * applicant becomes its captain) or declines. One application per member per event.
 */
export const eventTeamApplications = pgTable(
  'event_team_application',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    teamName: text('team_name').notNull(),
    note: text('note'), // who will play, anything the conveners should know
    status: approvalStatusEnum('status').notNull().default('pending'),
    reason: text('reason'), // why it was declined
    teamId: integer('team_id').references(() => eventSportTeams.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('event_team_application_event_user_idx').on(t.eventId, t.userId)],
);

/** A player in a sports team: a member (usually a registrant) or just a typed name. */
export const eventSportPlayers = pgTable(
  'event_sport_player',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    teamId: integer('team_id')
      .notNull()
      .references(() => eventSportTeams.id, { onDelete: 'cascade' }),
    userId: integer('user_id').references(() => users.id),
    name: text('name').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('event_sport_player_team_idx').on(t.teamId),
    // A member plays in one team per event.
    uniqueIndex('event_sport_player_event_user_idx').on(t.eventId, t.userId),
  ],
);

/** One match in a sports event's schedule. Scores are filled in once it's played. */
export const eventMatches = pgTable(
  'event_match',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    round: text('round'),
    homeTeamId: integer('home_team_id')
      .notNull()
      .references(() => eventSportTeams.id, { onDelete: 'cascade' }),
    awayTeamId: integer('away_team_id')
      .notNull()
      .references(() => eventSportTeams.id, { onDelete: 'cascade' }),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    place: text('place'),
    homeScore: integer('home_score'),
    awayScore: integer('away_score'),
    createdAt: createdAt(),
  },
  (t) => [
    index('event_match_event_idx').on(t.eventId),
    check('event_match_two_teams', sql`${t.homeTeamId} <> ${t.awayTeamId}`),
    check(
      'event_match_scores',
      sql`(${t.homeScore} is null) = (${t.awayScore} is null) and coalesce(${t.homeScore}, 0) >= 0 and coalesce(${t.awayScore}, 0) >= 0`,
    ),
  ],
);

/** Questions and comments on an event, with one level of replies (`parentId`). */
export const eventComments = pgTable(
  'event_comment',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    parentId: integer('parent_id'),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    body: text('body').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('event_comment_event_idx').on(t.eventId, t.createdAt),
    foreignKey({ columns: [t.parentId], foreignColumns: [t.id] }).onDelete('cascade'),
  ],
);

/** Rating (1-5) and optional comment from a confirmed registrant after the event. */
export const eventFeedback = pgTable(
  'event_feedback',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    rating: integer('rating').notNull(),
    comment: text('comment'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('event_feedback_event_user_idx').on(t.eventId, t.userId),
    check('event_feedback_rating_range', sql`${t.rating} between 1 and 5`),
  ],
);

/**
 * Budget lines of an event. Amounts are whole taka.
 * `planned` lines are the plan made before the event; the others are what actually came in or
 * was spent. An actual expense can belong to a segment (spent from that segment's share).
 */
export const eventBudgetItems = pgTable(
  'event_budget_item',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    type: budgetTypeEnum('type').notNull(),
    planned: boolean('planned').notNull().default(false),
    segmentId: integer('segment_id').references(() => eventSegments.id, { onDelete: 'set null' }),
    category: text('category').notNull(),
    amount: integer('amount').notNull(),
    note: text('note'),
    createdBy: integer('created_by')
      .notNull()
      .references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [
    index('event_budget_item_event_idx').on(t.eventId),
    check('event_budget_amount_positive', sql`${t.amount} > 0`),
  ],
);

// ---------- Committee ----------

export const committeeSessions = pgTable(
  'committee_session',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(), // e.g. "2025-26"
    startYear: integer('start_year').notNull(),
    endYear: integer('end_year').notNull(),
    isCurrent: boolean('is_current').notNull().default(false),
    status: approvalStatusEnum('status').notNull().default('pending'),
    rejectionReason: text('rejection_reason'),
    pendingRevision: jsonb('pending_revision'), // whole session + member list snapshot
    createdBy: integer('created_by')
      .notNull()
      .references(() => users.id),
    approvedBy: integer('approved_by').references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Only one committee can be current at a time.
    uniqueIndex('committee_session_one_current_idx')
      .on(t.isCurrent)
      .where(sql`${t.isCurrent} = true`),
    check('committee_session_years', sql`${t.endYear} >= ${t.startYear}`),
  ],
);

export const committeeMembers = pgTable(
  'committee_member',
  {
    id: serial('id').primaryKey(),
    committeeSessionId: integer('committee_session_id')
      .notNull()
      .references(() => committeeSessions.id, { onDelete: 'cascade' }),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }), // null = typed by hand
    displayName: text('display_name').notNull(),
    post: text('post').notNull(), // copied from committee_post so old records keep their names
    rank: integer('rank').notNull().default(0), // display order
    academicSession: text('academic_session'),
    departmentId: integer('department_id').references(() => departments.id),
    phone: text('phone'),
    email: text('email'),
    photoUrl: text('photo_url'),
  },
  (t) => [index('committee_member_session_idx').on(t.committeeSessionId, t.rank)],
);

// ---------- Content ----------

/** Achievements and blogs share one table and one review flow. */
export const posts = pgTable(
  'post',
  {
    id: serial('id').primaryKey(),
    type: postTypeEnum('type').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    imageUrl: text('image_url'),
    audience: audienceEnum('audience').notNull().default('public'),
    status: postStatusEnum('status').notNull().default('pending'),
    feedback: text('feedback'),
    pendingRevision: jsonb('pending_revision'),
    authorId: integer('author_id')
      .notNull()
      .references(() => users.id),
    reviewedBy: integer('reviewed_by').references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('post_listing_idx').on(t.type, t.status, t.createdAt),
    index('post_author_idx').on(t.authorId),
  ],
);

// ---------- Notifications ----------

export const notifications = pgTable(
  'notification',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(), // e.g. "event.published"
    title: text('title').notNull(),
    body: text('body').notNull(),
    link: text('link'),
    channel: notificationChannelEnum('channel').notNull().default('in_app'),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('notification_user_idx').on(t.userId, t.createdAt)],
);

/** Opt-outs for the notification types that can be turned off. Missing row = enabled. */
export const notificationPreferences = pgTable(
  'notification_preference',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    enabled: boolean('enabled').notNull().default(true),
  },
  (t) => [uniqueIndex('notification_preference_user_type_idx').on(t.userId, t.type)],
);

// ---------- Audit log (append-only) ----------

export const auditLogs = pgTable(
  'audit_log',
  {
    id: serial('id').primaryKey(),
    actorId: integer('actor_id')
      .notNull()
      .references(() => users.id),
    action: text('action').notNull(), // e.g. "event.approve"
    targetType: text('target_type').notNull(),
    targetId: integer('target_id'),
    summary: text('summary').notNull(),
    before: jsonb('before'),
    after: jsonb('after'),
    createdAt: createdAt(),
  },
  (t) => [
    index('audit_log_created_idx').on(t.createdAt),
    index('audit_log_actor_idx').on(t.actorId),
    index('audit_log_action_idx').on(t.action),
  ],
);
