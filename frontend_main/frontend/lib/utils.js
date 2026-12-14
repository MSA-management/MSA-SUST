// lib/utils.js

/**
 * Merge class names conditionally, filtering out falsy values.
 * Lightweight alternative to `clsx` for this project's simple needs.
 */
export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

/**
 * Format a date string (e.g. "2026-09-12") into a readable label.
 */
export function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}