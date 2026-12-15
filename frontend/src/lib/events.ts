import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { api } from "./api";

export type EventStatus = "pending" | "published" | "rejected" | "cancelled";
export type RegistrationStatus = "pending" | "confirmed" | "rejected" | "cancelled";

export type EventType = "food" | "cultural" | "sports" | "tour" | "seminar" | "other";

/** Event kinds, with the segments the team page suggests for each. */
export const EVENT_TYPES: { value: EventType; label: string; hint: string; segments: string[] }[] = [
  {
    value: "food",
    label: "Food feast",
    hint: "BBQ, Chorui Bhati, Iftar, Picnic",
    segments: ["Bazar & Purchase", "Cooking", "Serving", "Venue & Setup", "Decoration"],
  },
  {
    value: "cultural",
    label: "Cultural",
    hint: "Programme, Music, Drama, Pohela Boishakh",
    segments: ["Stage & Sound", "Performances", "Decoration", "Hosting", "Refreshments"],
  },
  {
    value: "sports",
    label: "Sports",
    hint: "Football, Cricket, Badminton Tournament",
    segments: ["Fixtures & Referees", "Equipment", "Ground", "Prizes", "Refreshments"],
  },
  {
    value: "tour",
    label: "Tour",
    hint: "Day Trip, Study Tour, Picnic Spot",
    segments: ["Transport", "Food", "Accommodation", "Tickets & Entry", "First Aid"],
  },
  {
    value: "seminar",
    label: "Seminar / Workshop",
    hint: "Career Talk, Training, Orientation",
    segments: ["Guests & Speakers", "Hall & Sound", "Registration Desk", "Refreshments"],
  },
  { value: "other", label: "Other", hint: "Anything Else", segments: ["Planning", "Logistics", "Refreshments"] },
];
export const eventTypeLabel = (type: EventType) => EVENT_TYPES.find((t) => t.value === type)?.label ?? "Other";

export type PaymentAccount = { id?: number; provider: string; accountNumber: string };

/** What the event form sends (and what a pending revision holds). Dates are ISO strings. */
export type EventInput = {
  title: string;
  type: EventType;
  description: string;
  startsAt: string;
  endsAt: string;
  venue: string;
  coverUrl: string | null;
  capacity: number | null;
  fee: number | null;
  registrationDeadline: string | null;
  paymentAccounts: PaymentAccount[];
};

export type EventCard = {
  id: number;
  title: string;
  type: EventType;
  startsAt: string;
  endsAt: string;
  venue: string;
  coverUrl: string | null;
  fee: number | null;
  capacity: number | null;
  status: EventStatus;
};

export type ClosedReason = "not_published" | "ended" | "closed" | "deadline_passed" | "full";

export type EventDetail = EventCard & {
  description: string;
  registrationDeadline: string | null;
  registrationClosedAt: string | null; // closed by a moderator
  rejectionReason: string | null;
  pendingRevision: { data: EventInput; submittedBy: number; submittedAt: string } | null;
  createdBy: number;
  paymentAccounts: Required<PaymentAccount>[];
  updates: { id: number; text: string; createdAt: string }[];
  seatsTaken: number;
  spotsLeft: number | null;
  registration: { open: boolean; reason: ClosedReason | null };
  recap: string | null;
  recapPhotos: string[];
  myRegistration: {
    status: RegistrationStatus;
    paymentAccountId: number | null;
    transactionId: string | null;
    senderAccount: string | null;
    rejectionReason: string | null;
  } | null;
};

export type ReviewItem = {
  id: number;
  title: string;
  startsAt: string;
  venue: string;
  status: EventStatus;
  rejectionReason: string | null;
  hasPendingRevision: boolean;
  createdBy: string;
  updatedAt: string;
};

export type Registrant = {
  id: number;
  status: RegistrationStatus;
  attended: boolean;
  transactionId: string | null;
  senderAccount: string | null;
  rejectionReason: string | null;
  provider: string | null;
  paidTo: string | null;
  registeredAt: string;
  user: {
    id: number;
    fullName: string;
    username: string;
    email: string;
    session: string;
    department: string | null;
  };
};

export type PaymentGroup = {
  event: { id: number; title: string; fee: number; startsAt: string };
  registrations: {
    id: number;
    transactionId: string | null;
    senderAccount: string | null;
    provider: string | null;
    paidTo: string | null;
    submittedAt: string;
    user: { id: number; fullName: string; username: string };
  }[];
};

// ---------- Organising team ----------

export type VolunteerStatus = "pending" | "approved" | "rejected";

export type TeamMember = {
  id: number;
  segmentId: number;
  status: VolunteerStatus;
  isHead: boolean;
  note?: string | null; // moderators only
  user: {
    id: number;
    fullName: string;
    username: string;
    photoUrl: string | null;
    session: string | null;
    department: string | null;
  };
};

export type Segment = {
  id: number;
  name: string;
  description: string | null;
  budget: number | null; // organisers only
  members: TeamMember[];
};

export type MemberSummary = TeamMember["user"];

export type Team = {
  conveners: { id: number; user: MemberSummary }[];
  iAmConvener: boolean;
  segments: Segment[];
  myVolunteer: { id: number; segmentId: number; status: VolunteerStatus; isHead: boolean } | null;
};

// ---------- Sports ----------

export type SportTeam = {
  id: number;
  name: string;
  captainId: number | null;
  captain: string | null;
  players: { id: number; teamId: number; userId: number | null; name: string; username: string | null; photoUrl: string | null }[];
};

export type Match = {
  id: number;
  round: string | null;
  homeTeamId: number;
  awayTeamId: number;
  startsAt: string | null;
  place: string | null;
  homeScore: number | null;
  awayScore: number | null;
};

export type TeamApplication = {
  id: number;
  teamName: string;
  note: string | null;
  status: "pending" | "approved" | "rejected";
  reason: string | null;
  createdAt: string;
  user: { id: number; fullName: string; username: string };
};

export type Sports = {
  canEdit: boolean; // conveners and moderators: teams, applications, schedule
  canAddPlayers: boolean; // conveners only
  registrationOpen: boolean;
  scheduleOpen: boolean; // only once registration has closed
  teams: SportTeam[];
  matches: Match[];
  unassigned: { userId: number; fullName: string }[];
  applications: TeamApplication[];
  myApplication: Pick<TeamApplication, "id" | "teamName" | "status" | "reason"> | null;
  canApply: boolean;
};

/** Points table from played matches: win 3, draw 1. */
export function standings(teams: SportTeam[], matches: Match[]) {
  const rows = new Map(
    teams.map((t) => [t.id, { id: t.id, name: t.name, played: 0, won: 0, drawn: 0, lost: 0, for: 0, against: 0, points: 0 }]),
  );
  for (const m of matches) {
    if (m.homeScore === null || m.awayScore === null) continue;
    const home = rows.get(m.homeTeamId);
    const away = rows.get(m.awayTeamId);
    if (!home || !away) continue;
    home.played++;
    away.played++;
    home.for += m.homeScore;
    home.against += m.awayScore;
    away.for += m.awayScore;
    away.against += m.homeScore;
    if (m.homeScore > m.awayScore) {
      home.won++;
      away.lost++;
      home.points += 3;
    } else if (m.homeScore < m.awayScore) {
      away.won++;
      home.lost++;
      away.points += 3;
    } else {
      home.drawn++;
      away.drawn++;
      home.points++;
      away.points++;
    }
  }
  return [...rows.values()].sort(
    (a, b) => b.points - a.points || b.for - b.against - (a.for - a.against) || b.for - a.for || a.name.localeCompare(b.name),
  );
}

// ---------- Discussion and feedback ----------

export type EventComment = {
  id: number;
  body: string;
  createdAt: string;
  author: { id: number; fullName: string; username: string | null; photoUrl: string | null };
  organiser: boolean;
  canDelete: boolean;
};
export type EventQuestion = EventComment & { replies: EventComment[] };

export type Feedback = {
  count: number;
  average: number | null;
  distribution: { rating: number; n: number }[];
  canGive: boolean;
  mine: { rating: number; comment: string | null } | null;
  entries: { rating: number; comment: string | null; updatedAt: string; fullName: string }[] | null;
};

// ---------- Queries ----------

export const eventKeys = {
  all: ["events"] as const,
  list: (when: "upcoming" | "past") => ["events", "list", when] as const,
  detail: (id: number) => ["events", "detail", id] as const,
  review: ["events", "review"] as const,
  payments: ["events", "payments"] as const,
  registrants: (id: number, search: string) => ["events", "registrants", id, search] as const,
  team: (id: number) => ["events", "team", id] as const,
  comments: (id: number) => ["events", "comments", id] as const,
  feedback: (id: number) => ["events", "feedback", id] as const,
  budget: (id: number) => ["events", "budget", id] as const,
  checkin: (id: number, search: string) => ["events", "checkin", id, search] as const,
  sports: (id: number) => ["events", "sports", id] as const,
};

export const useSports = (id: number, enabled = true) =>
  useQuery({ queryKey: eventKeys.sports(id), queryFn: () => api<Sports>(`/events/${id}/sports`), enabled });

export const useEventList = (when: "upcoming" | "past") =>
  useQuery({
    queryKey: eventKeys.list(when),
    queryFn: () => api<EventCard[]>(`/events?when=${when}`),
  });

export const useEvent = (id: number) =>
  useQuery({ queryKey: eventKeys.detail(id), queryFn: () => api<EventDetail>(`/events/${id}`) });

export const useTeam = (id: number) =>
  useQuery({ queryKey: eventKeys.team(id), queryFn: () => api<Team>(`/events/${id}/team`) });

export const useComments = (id: number, enabled: boolean) =>
  useQuery({
    queryKey: eventKeys.comments(id),
    queryFn: () => api<EventQuestion[]>(`/events/${id}/comments`),
    enabled,
  });

export const useFeedback = (id: number) =>
  useQuery({ queryKey: eventKeys.feedback(id), queryFn: () => api<Feedback>(`/events/${id}/feedback`) });

export const useProviders = () =>
  useQuery({
    queryKey: ["events", "providers"],
    queryFn: () => api<string[]>("/events/providers"),
    staleTime: Infinity,
  });

// ---------- Formatting ----------

export const taka = (n: number) => `৳${n.toLocaleString("en-US")}`;

export const formatFee = (fee: number | null) => (fee ? `৳${fee.toLocaleString("en-US")}` : "Free");

export const formatWhen = (startsAt: string, endsAt: string) => {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const sameDay = start.toDateString() === end.toDateString();
  return sameDay
    ? `${format(start, "EEE, d MMM yyyy · h:mm a")} – ${format(end, "h:mm a")}`
    : `${format(start, "d MMM yyyy, h:mm a")} – ${format(end, "d MMM yyyy, h:mm a")}`;
};

export const CLOSED_TEXT: Record<ClosedReason, string> = {
  not_published: "Registration is not open.",
  ended: "This event has ended.",
  closed: "Registration has been closed by the organisers.",
  deadline_passed: "The registration deadline has passed.",
  full: "This event is full.",
};

/** <input type="datetime-local"> value ↔ ISO string, in the viewer's time zone. */
export const toLocalInput = (iso: string | null) =>
  iso ? format(new Date(iso), "yyyy-MM-dd'T'HH:mm") : "";
/** A complete "yyyy-MM-ddTHH:mm" value as ISO; half-filled or empty gives null. */
export const fromLocalInput = (value: string) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
};

/** The link to share: a small page with link-preview tags that forwards to the event page. */
export const shareUrl = (id: number) => `${window.location.origin}/api/share/events/${id}`;
