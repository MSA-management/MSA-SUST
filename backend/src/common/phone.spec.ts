import { describe, expect, it } from 'vitest';
import { optionalPhone } from './phone.js';

describe('optionalPhone', () => {
  it('keeps an 11-digit number starting with 01', () => {
    expect(optionalPhone.parse('01712345678')).toBe('01712345678');
  });
  it('removes spaces, dashes and the +88 prefix', () => {
    expect(optionalPhone.parse('+88 01712-345678')).toBe('01712345678');
    expect(optionalPhone.parse('+880 1711-000000')).toBe('01711000000');
    expect(optionalPhone.parse('8801712345678')).toBe('01712345678');
  });
  it('stores international numbers in E.164 form', () => {
    expect(optionalPhone.parse('+49 151 2345 6789')).toBe('+4915123456789');
    expect(optionalPhone.parse('+1 (417) 555-0142')).toBe('+14175550142');
    expect(optionalPhone.parse('+44 20.7946.0958')).toBe('+442079460958');
  });
  it('turns an empty string into null', () => {
    expect(optionalPhone.parse('')).toBeNull();
    expect(optionalPhone.parse(null)).toBeNull();
  });
  it('rejects anything else', () => {
    for (const bad of [
      '12345', '0171234567', '021234567890', '01a12345678',
      '4915123456789', // international without +
      '+0151234567', // country code can't start with 0
      '+1234567', // too short
      '+1234567890123456', // too long
      '+49 151 abc',
    ]) {
      expect(optionalPhone.safeParse(bad).success).toBe(false);
    }
  });
});
