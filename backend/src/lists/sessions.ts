import { z } from 'zod';

/** Academic sessions members pick from: 1991-92 up to 2028-29, newest first. */
export const FIRST_SESSION_YEAR = 1991;
export const LAST_SESSION_YEAR = 2028;

export const SESSIONS: string[] = Array.from(
  { length: LAST_SESSION_YEAR - FIRST_SESSION_YEAR + 1 },
  (_, i) => {
    const start = LAST_SESSION_YEAR - i;
    return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
  },
);

export const sessionSchema = z
  .string()
  .trim()
  .refine((v) => SESSIONS.includes(v), `Pick a session from 1991-92 to 2028-29`);
