import { describe, expect, it } from 'vitest';
import { SESSIONS, sessionSchema } from './sessions.js';

describe('academic sessions', () => {
  it('runs from 2028-29 down to 1991-92', () => {
    expect(SESSIONS[0]).toBe('2028-29');
    expect(SESSIONS.at(-1)).toBe('1991-92');
    expect(SESSIONS).toContain('1999-00');
    expect(SESSIONS).toHaveLength(38);
  });

  it('accepts only listed sessions', () => {
    expect(sessionSchema.safeParse('2019-20').success).toBe(true);
    expect(sessionSchema.safeParse('1989-90').success).toBe(false);
    expect(sessionSchema.safeParse('2019-21').success).toBe(false);
  });
});
