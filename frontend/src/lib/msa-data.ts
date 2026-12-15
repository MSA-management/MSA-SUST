/**
 * Default picture for anyone without a photo: a plain grey person silhouette, made here as an
 * inline SVG (no outside service, so names never leave the site). The name is unused but kept
 * so callers read naturally: `photoUrl ?? avatarFor(name)`.
 */
const SILHOUETTE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
      `<rect width="64" height="64" fill="#e5e5e5"/>` +
      `<circle cx="32" cy="25" r="11" fill="#a3a3a3"/>` +
      `<path d="M12 58c2-12 10-18 20-18s18 6 20 18z" fill="#a3a3a3"/>` +
      `</svg>`,
  );

/** Every member's home district: the association is for students from Mymensingh. */
export const HOME_DISTRICT = "Mymensingh";

export const avatarFor = (_name?: string) => SILHOUETTE;
