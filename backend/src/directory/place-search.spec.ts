import { describe, expect, it } from 'vitest';
import { normalizePlace, placeTerms } from './place-search.js';

describe('placeTerms', () => {
  it('maps the ways people write the USA to United States', () => {
    for (const typed of ['USA', 'us', 'U.S.A', 'u.s.a.', 'America', 'United States of America', ' united states ']) {
      const { contains, words } = placeTerms(typed);
      expect(contains).toContain('united states');
      expect(words).toEqual(expect.arrayContaining(['usa', 'america']));
    }
  });

  it('knows the other country aliases', () => {
    expect(placeTerms('UK').contains).toContain('united kingdom');
    expect(placeTerms('England').contains).toContain('united kingdom');
    expect(placeTerms('Britain').contains).toContain('united kingdom');
    expect(placeTerms('UAE').contains).toContain('united arab emirates');
    expect(placeTerms('KSA').contains).toContain('saudi arabia');
    expect(placeTerms('Deutschland').contains).toContain('germany');
    expect(placeTerms('Germany').words).toContain('deutschland');
  });

  it('searches an alias only as a whole word', () => {
    const { contains, words } = placeTerms('us');
    expect(contains).not.toContain('us');
    expect(words).toContain('us');
  });

  it('expands institution short names and partial names', () => {
    expect(placeTerms('SUST').contains).toContain('shahjalal university of science and technology');
    expect(placeTerms('Shahjalal')).toEqual({ contains: ['shahjalal university of science and technology', 'shahjalal'], words: ['sust'] });
    expect(placeTerms('BUET').contains).toContain('bangladesh university of engineering and technology');
    expect(placeTerms('DU').contains).toContain('university of dhaka');
    expect(placeTerms('Dhaka University').contains).toContain('university of dhaka');
  });

  it('passes anything else through as typed', () => {
    expect(placeTerms('Tokyo')).toEqual({ contains: ['tokyo'], words: [] });
    expect(placeTerms('  ')).toEqual({ contains: [], words: [] });
    expect(normalizePlace('  U.S.A.   West ')).toBe('usa west');
  });
});
