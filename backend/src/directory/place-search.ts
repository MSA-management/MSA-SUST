/**
 * Directory "place" search: turns what people type ("USA", "U.S.A", "SUST") into search terms.
 * Pure functions, so the alias rules are unit-tested without a database.
 */

/** Country (as stored in `user.country`, from COUNTRIES) -> other ways people write it. */
export const COUNTRY_ALIASES: Record<string, string[]> = {
  'United States': ['usa', 'us', 'america', 'united states of america'],
  'United Kingdom': ['uk', 'england', 'britain', 'great britain'],
  'United Arab Emirates': ['uae'],
  'Saudi Arabia': ['ksa'],
  Germany: ['deutschland'],
};

/** Institution full name -> short names. */
export const INSTITUTION_ALIASES: Record<string, string[]> = {
  'Shahjalal University of Science and Technology': ['sust'],
  'Bangladesh University of Engineering and Technology': ['buet'],
  'University of Dhaka': ['du', 'dhaka university'],
};

export interface PlaceTerms {
  /** Matched as a substring (institution, subject, country). */
  contains: string[];
  /** Matched as whole words only, so "us" doesn't hit "Business" (institution, subject). */
  words: string[];
}

/** Lower case, no dots, single spaces: "U.S.A " -> "usa". */
export const normalizePlace = (text: string) =>
  text.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();

/**
 * Search terms for a typed place. A country or institution typed by its full name or any alias
 * expands to the full name (substring) plus all its aliases (whole words). Typing part of an
 * institution's name ("Shahjalal") also brings in its short names.
 */
export function placeTerms(input: string): PlaceTerms {
  const typed = normalizePlace(input);
  if (!typed) return { contains: [], words: [] };
  const contains = new Set<string>();
  const words = new Set<string>();

  const expand = (aliases: Record<string, string[]>, partial: boolean) => {
    for (const [name, short] of Object.entries(aliases)) {
      const full = normalizePlace(name);
      const hit = full === typed || short.includes(typed) || (partial && typed.length >= 4 && full.includes(typed));
      if (!hit) continue;
      contains.add(full);
      short.forEach((s) => words.add(s));
    }
  };
  expand(COUNTRY_ALIASES, false);
  expand(INSTITUTION_ALIASES, true);

  // What was typed is searched as is, unless it is itself an alias (then only as a whole word).
  if (!words.has(typed)) contains.add(typed);
  return { contains: [...contains], words: [...words] };
}
