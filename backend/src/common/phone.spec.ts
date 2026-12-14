import { describe, expect, it } from 'vitest';
import { optionalPhone } from './phone.js';

describe('optionalPhone', () => {
  it('keeps an 11-digit number starting with 01', () => {
    expect(optionalPhone.parse('01712345678')).toBe('01712345678');
  });
  it('removes spaces, dashes and the +88 prefix', () => {
    expect(optionalPhone.parse('+88 01712-345678')).toBe('01712345678');
    expect(optionalPhone.parse('8801712345678')).toBe('01712345678');
  });
  it('turns an empty string into null', () => {
    expect(optionalPhone.parse('')).toBeNull();
    expect(optionalPhone.parse(null)).toBeNull();
  });
  it('rejects anything else', () => {
    for (const bad of ['12345', '0171234567', '021234567890', '01a12345678']) {
      expect(optionalPhone.safeParse(bad).success).toBe(false);
    }
  });
});
