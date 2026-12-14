import { describe, expect, it } from 'vitest';
import { roundRobin } from './sports.service.js';

const key = ([a, b]: [number, number]) => [a, b].sort().join('-');

describe('roundRobin', () => {
  it.each([2, 3, 4, 5, 6, 7, 8])('every pair meets exactly once with %i teams', (n) => {
    const teams = Array.from({ length: n }, (_, i) => i + 1);
    const rounds = roundRobin(teams);
    const pairs = rounds.flat().map(key);
    expect(pairs.length).toBe((n * (n - 1)) / 2);
    expect(new Set(pairs).size).toBe(pairs.length);
    // Nobody plays twice in one round.
    for (const round of rounds) {
      const seen = round.flat();
      expect(new Set(seen).size).toBe(seen.length);
    }
    expect(rounds.length).toBe(n % 2 ? n : n - 1);
  });
});
