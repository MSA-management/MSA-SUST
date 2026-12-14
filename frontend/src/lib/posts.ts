import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

export type PostType = "achievement" | "blog";
export type PostStatus = "pending" | "approved" | "rejected" | "removed";
export type Audience = "public" | "members";

export type PostInput = { title: string; body: string; imageUrl: string | null; audience: Audience };

type Author = { id: number; fullName: string; username: string; photoUrl: string | null };

export type PostCard = {
  id: number;
  title: string;
  excerpt: string;
  imageUrl: string | null;
  audience: Audience;
  createdAt: string;
  author: Author;
};

export type PostDetail = PostInput & {
  id: number;
  type: PostType;
  status: PostStatus;
  feedback: string | null;
  pendingEdit: { data: PostInput; submittedAt: string } | null;
  createdAt: string;
  updatedAt: string;
  author: Author;
  canEdit: boolean;
};

export type MyPost = {
  id: number;
  type: PostType;
  title: string;
  status: PostStatus;
  feedback: string | null;
  audience: Audience;
  hasPendingEdit: boolean;
  updatedAt: string;
};

export type ReviewPost = { id: number; type: PostType; title: string; status: PostStatus; hasPendingEdit: boolean; updatedAt: string; author: Author };

export const POST_LABEL: Record<PostType, { one: string; many: string; path: "/achievements" | "/blogs" }> = {
  achievement: { one: "Achievement", many: "Achievements", path: "/achievements" },
  blog: { one: "Blog", many: "Blogs", path: "/blogs" },
};

export const postKeys = {
  all: ["posts"] as const,
  list: (type: PostType, page: number) => ["posts", "list", type, page] as const,
  detail: (id: number) => ["posts", "detail", id] as const,
  mine: ["posts", "mine"] as const,
  review: ["posts", "review"] as const,
};

export const usePostList = (type: PostType, page: number) =>
  useQuery({
    queryKey: postKeys.list(type, page),
    queryFn: () => api<{ page: number; pageSize: number; total: number; items: PostCard[] }>(`/posts?type=${type}&page=${page}`),
    placeholderData: (prev) => prev,
  });

export const usePost = (id: number) => useQuery({ queryKey: postKeys.detail(id), queryFn: () => api<PostDetail>(`/posts/${id}`) });
