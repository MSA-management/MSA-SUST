import { redirect } from "@tanstack/react-router";

/**
 * Parts of the site that are built but hidden for now. The backend still serves them; set a
 * flag to true to show its links and pages again.
 * - posts: Achievements (member posts, review queue, My posts)
 * - blogs: the Blogs half of posts (needs posts on too)
 * - announcements: staff announcements to all members
 */
export const FEATURES = {
  posts: true,
  blogs: false,
  announcements: false,
} as const;

export type Feature = keyof typeof FEATURES;

/**
 * For a route's `beforeLoad`: while the feature is hidden, opening its URL goes to `to`
 * (home for public pages, the dashboard for staff pages).
 */
export const hideUnless =
  (feature: Feature, to: "/" | "/manage" = "/") =>
  () => {
    if (!FEATURES[feature]) throw redirect({ to });
  };
