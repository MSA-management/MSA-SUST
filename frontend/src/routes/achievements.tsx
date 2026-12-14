import { createFileRoute } from "@tanstack/react-router";
import { PostList } from "@/components/msa/post-list";
import { hideUnless } from "@/lib/features";

export const Route = createFileRoute("/achievements")({
  beforeLoad: hideUnless("posts"),
  head: () => ({ meta: [{ title: "Achievements — Mymensingh Student Association" }] }),
  component: () => <PostList type="achievement" />,
});
