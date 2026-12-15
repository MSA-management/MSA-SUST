import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

// ---------- Directory ----------

export type Tag = "advisor" | "alumni" | null;

export type DirectoryCard = {
  username: string;
  fullName: string;
  photoUrl: string | null;
  session: string;
  department: string;
  profession: string | null;
  tag: Tag;
};

export type DirectoryPage = { page: number; pageSize: number; total: number; items: DirectoryCard[] };

export type DirectoryFilters = {
  search: string; // name, profession or job
  place: string; // university/institution or country
  session: string;
  departmentId: string;
  upazilaId: string;
  page: number;
};

export type MemberProfile = Omit<DirectoryCard, "department"> & {
  department: string;
  advisorPost: string | null;
  upazila: string | null;
  bio: string | null;
  profession: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  country: string | null;
  education: Education[];
  facebookUrl: string | null;
  linkedinUrl: string | null;
  isOwnProfile: boolean;
};

/** One education entry (Facebook style). `id` is only present on the owner's own list. */
export type Education = {
  id?: number;
  institution: string;
  degree: string;
  subject: string | null;
  startYear: number | null;
  endYear: number | null;
};

/** "PhD · Physics · 2019 – present", for one line under the institution. */
export function educationLine(e: Education) {
  const years =
    e.startYear && e.endYear
      ? `${e.startYear} – ${e.endYear}`
      : e.startYear
        ? `${e.startYear} – present`
        : e.endYear
          ? `Finished ${e.endYear}`
          : null;
  return [e.degree, e.subject, years].filter(Boolean).join(" · ");
}

/** An advisor in the directory's advisors section; username is set when the profile can be opened. */
export type Advisor = {
  id: number;
  name: string;
  post: string;
  photoUrl: string | null;
  department: string | null;
  username: string | null;
  /** Only for signed-in viewers. */
  email: string | null;
  phone: string | null;
};

export function useDirectory(f: DirectoryFilters) {
  const params = new URLSearchParams({ page: String(f.page) });
  if (f.search) params.set("search", f.search);
  if (f.place) params.set("place", f.place);
  if (f.session) params.set("session", f.session);
  if (f.departmentId) params.set("departmentId", f.departmentId);
  if (f.upazilaId) params.set("upazilaId", f.upazilaId);
  return useQuery({
    queryKey: ["directory", params.toString()],
    queryFn: () => api<DirectoryPage>(`/directory?${params}`),
    placeholderData: (prev) => prev,
  });
}

export const useDirectorySessions = () =>
  useQuery({ queryKey: ["directory", "sessions"], queryFn: () => api<string[]>("/directory/sessions") });

/** Advisors, narrowed by the same search box (name, post, profession; "teacher" lists them all). */
export const useAdvisors = (search = "") =>
  useQuery({
    queryKey: ["directory", "advisors", search],
    queryFn: () =>
      api<Advisor[]>(search ? `/directory/advisors?${new URLSearchParams({ search })}` : "/directory/advisors"),
    placeholderData: (prev) => prev,
  });

export const useMemberProfile = (username: string) =>
  useQuery({ queryKey: ["directory", "profile", username], queryFn: () => api<MemberProfile>(`/directory/${encodeURIComponent(username)}`) });

export const TAG_LABEL: Record<Exclude<Tag, null>, string> = { advisor: "Advisor", alumni: "Alumni" };

// ---------- Committee ----------

export type CommitteeSessionItem = { id: number; name: string; startYear: number; endYear: number; isCurrent: boolean };

export type CommitteeMemberInput = {
  userId: number | null;
  displayName: string;
  post: string;
  rank: number;
  academicSession: string | null;
  departmentId: number | null;
  phone: string | null;
  email: string | null;
};

export type CommitteeInput = {
  name: string;
  startYear: number;
  endYear: number;
  isCurrent: boolean;
  members: CommitteeMemberInput[];
};

export type CommitteeDetail = {
  id: number;
  name: string;
  startYear: number;
  endYear: number;
  isCurrent: boolean;
  status: "pending" | "approved" | "rejected";
  rejectionReason: string | null;
  pendingChange: { data: CommitteeInput; submittedBy: number; submittedAt: string } | null;
  members: (CommitteeMemberInput & {
    id: number;
    department: string | null;
    photoUrl: string | null;
    username: string | null;
  })[];
};

export type CommitteeReviewItem = {
  id: number;
  name: string;
  status: "pending" | "approved" | "rejected";
  rejectionReason: string | null;
  hasPendingChange: boolean;
  createdBy: string;
  updatedAt: string;
};

export const committeeKeys = {
  all: ["committee"] as const,
  sessions: ["committee", "sessions"] as const,
  detail: (id: number) => ["committee", "detail", id] as const,
  review: ["committee", "review"] as const,
  posts: ["committee", "posts"] as const,
};

export const useCommitteeSessions = () =>
  useQuery({ queryKey: committeeKeys.sessions, queryFn: () => api<CommitteeSessionItem[]>("/committee") });

export const useCommittee = (id: number | null) =>
  useQuery({
    queryKey: committeeKeys.detail(id ?? 0),
    queryFn: () => api<CommitteeDetail>(`/committee/${id}`),
    enabled: id !== null,
  });

export const useCommitteePosts = () =>
  useQuery({
    queryKey: committeeKeys.posts,
    queryFn: () => api<{ id: number; name: string; rank: number }[]>("/committee/posts"),
  });
