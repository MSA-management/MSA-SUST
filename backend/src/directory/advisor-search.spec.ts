import { describe, expect, it } from 'vitest';
import { isAdvisorWord } from './directory.service.js';

describe('isAdvisorWord', () => {
  it('treats teacher-like words (and their start) as "all advisors"', () => {
    for (const word of ['teacher', 'Teachers', 'teach', 'professor', 'Associate Professor', 'adviser', 'faculty', 'lecturer']) {
      expect(isAdvisorWord(word)).toBe(true);
    }
  });

  it('leaves other searches to the normal name/post/profession match', () => {
    for (const word of ['', 'te', 'engineer', 'Habib', 'xyz']) {
      expect(isAdvisorWord(word)).toBe(false);
    }
  });
});
