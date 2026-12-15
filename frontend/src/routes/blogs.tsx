import { createFileRoute } from "@tanstack/react-router";
import { PostList } from "@/components/msa/post-list";
import { hideUnless } from "@/lib/features";

export const Route = createFileRoute("/blogs")({
  beforeLoad: hideUnless("blogs"),
  head: () => ({ meta: [{ title: "Blogs — Mymensingh Student Association" }] }),
  component: () => <PostList type="blog" />,
});
