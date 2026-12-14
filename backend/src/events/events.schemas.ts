import { z } from 'zod';

/**
 * Mobile financial services offered for event fees. plan.md left this open; edit the list here.
 */
export const MFS_PROVIDERS = ['bKash', 'Nagad', 'Rocket', 'Upay'] as const;

/** Kinds of event (labels live in the frontend). Sports events get teams and fixtures. */
export const EVENT_TYPES = ['food', 'cultural', 'sports', 'tour', 'seminar', 'other'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

const paymentAccountSchema = z.object({
  id: z.number().int().positive().optional(), // set when editing an existing account
  provider: z.enum(MFS_PROVIDERS),
  // Bangladeshi mobile number: 11 digits starting with 01.
  accountNumber: z
    .string()
    .trim()
    .regex(/^01\d{9}$/, 'Use an 11-digit number starting with 01'),
});

/** Everything a moderator fills in. Used for create and for edits (full replacement). */
export const eventInputSchema = z
  .object({
    title: z.string().trim().min(3).max(150),
    type: z.enum(EVENT_TYPES).default('other'),
    description: z.string().trim().min(1).max(5000),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    venue: z.string().trim().min(2).max(200),
    coverUrl: z.url().max(500).nullable().default(null),
    capacity: z.number().int().positive().max(100_000).nullable().default(null),
    fee: z.number().int().positive().max(1_000_000).nullable().default(null), // whole taka
    registrationDeadline: z.coerce.date().nullable().default(null),
    paymentAccounts: z.array(paymentAccountSchema).max(5).default([]),
  })
  .superRefine((v, ctx) => {
    if (v.endsAt <= v.startsAt) {
      ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'Must be after the start time' });
    }
    if (v.registrationDeadline && v.registrationDeadline > v.endsAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['registrationDeadline'],
        message: 'Must be before the event ends',
      });
    }
    if (v.fee && v.paymentAccounts.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['paymentAccounts'],
        message: 'Add at least one payment account for a paid event',
      });
    }
  })
  // A free event keeps no payment accounts.
  .transform((v) => (v.fee ? v : { ...v, paymentAccounts: [] }));
export type EventInput = z.infer<typeof eventInputSchema>;

export const reasonSchema = z.object({ reason: z.string().trim().min(3).max(500) });
export type ReasonInput = z.infer<typeof reasonSchema>;

export const updateNoteSchema = z.object({ text: z.string().trim().min(1).max(1000) });
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;

export const idSchema = z.coerce.number().int().positive();

/** Empty text → null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null)
    .nullable()
    .default(null);

/**
 * One budget line: income (sponsor, fees) or expense (venue, food). Whole taka.
 * `planned` = part of the plan made beforehand; otherwise money that actually came in or
 * went out. An actual expense may name the segment that spent it.
 */
export const budgetItemSchema = z
  .object({
    type: z.enum(['income', 'expense']),
    planned: z.boolean().default(false),
    segmentId: z.number().int().positive().nullable().default(null),
    category: z.string().trim().min(2).max(100),
    amount: z.number().int().positive().max(100_000_000),
    note: optionalText(300),
  })
  .refine((v) => !v.segmentId || (v.type === 'expense' && !v.planned), {
    message: 'Only actual expenses belong to a segment',
    path: ['segmentId'],
  });
export type BudgetItemInput = z.infer<typeof budgetItemSchema>;

// ---------- Organising team ----------

export const segmentSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: optionalText(300),
  budget: z.number().int().min(0).max(100_000_000).nullable().default(null),
});
export type SegmentInput = z.infer<typeof segmentSchema>;

export const volunteerSchema = z.object({
  segmentId: z.number().int().positive(),
  note: optionalText(300),
});

export const volunteerDecisionSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
  segmentId: z.number().int().positive().optional(),
  isHead: z.boolean().optional(),
});
export type VolunteerDecision = z.infer<typeof volunteerDecisionSchema>;

export const addTeamMemberSchema = z.object({
  segmentId: z.number().int().positive(),
  userId: z.number().int().positive(),
  isHead: z.boolean().default(false), // segment leader (one per segment)
});

export const convenerSchema = z.object({ userId: z.number().int().positive() });

// ---------- Sports: teams and fixtures (conveners) ----------

export const sportTeamSchema = z.object({ name: z.string().trim().min(1).max(40) });

/** Creates teams "Team 1".."Team N" until the event has `count` teams. */
export const teamSetupSchema = z.object({ count: z.number().int().min(2).max(32) });

/** A student's request to enter a team in a sports event. */
export const teamApplicationSchema = z.object({
  teamName: z.string().trim().min(1).max(40),
  note: optionalText(500),
});
export type TeamApplicationInput = z.infer<typeof teamApplicationSchema>;

export const applicationDecisionSchema = z.object({
  approve: z.boolean(),
  reason: optionalText(300),
});
export type ApplicationDecision = z.infer<typeof applicationDecisionSchema>;

/** A player is a member (by id) or just a name typed in. */
export const playerSchema = z
  .object({
    userId: z.number().int().positive().nullable().default(null),
    name: optionalText(60),
  })
  .refine((v) => v.userId || v.name, { message: 'Pick a member or type a name', path: ['name'] });
export type PlayerInput = z.infer<typeof playerSchema>;

const score = z.number().int().min(0).max(999).nullable().default(null);
export const matchSchema = z
  .object({
    round: optionalText(40),
    homeTeamId: z.number().int().positive(),
    awayTeamId: z.number().int().positive(),
    startsAt: z.coerce.date().nullable().default(null),
    place: optionalText(100),
    homeScore: score,
    awayScore: score,
  })
  .superRefine((v, ctx) => {
    if (v.homeTeamId === v.awayTeamId) {
      ctx.addIssue({ code: 'custom', path: ['awayTeamId'], message: 'Pick two different teams' });
    }
    if ((v.homeScore === null) !== (v.awayScore === null)) {
      ctx.addIssue({ code: 'custom', path: ['awayScore'], message: 'Enter both scores or neither' });
    }
  });
export type MatchInput = z.infer<typeof matchSchema>;

// ---------- Discussion, feedback, recap ----------

export const commentSchema = z.object({
  body: z.string().trim().min(1).max(1000),
  parentId: z.number().int().positive().nullable().default(null),
});
export type CommentInput = z.infer<typeof commentSchema>;

export const feedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: optionalText(1000),
});
export type FeedbackInput = z.infer<typeof feedbackSchema>;

export const recapSchema = z.object({
  recap: optionalText(5000),
  photos: z.array(z.url().max(500)).max(10).default([]),
});
export type RecapInput = z.infer<typeof recapSchema>;

/** What a member sends to register for a paid event (at least one of the two). */
export const paymentSchema = z
  .object({
    paymentAccountId: z.number().int().positive(),
    transactionId: optionalText(50),
    senderAccount: optionalText(20),
  })
  .refine((v) => v.transactionId || v.senderAccount, {
    message: 'Enter the transaction ID or the number you paid from',
    path: ['transactionId'],
  });
export type PaymentInput = z.infer<typeof paymentSchema>;

export const attendanceSchema = z.object({ attended: z.boolean() });

export const registrantsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
});
