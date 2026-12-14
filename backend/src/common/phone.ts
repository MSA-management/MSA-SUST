import { z } from 'zod';

/**
 * Optional Bangladeshi mobile number: 11 digits starting with 01. Spaces and dashes are
 * removed, a leading +88 is dropped, and an empty string clears the field (null).
 */
export const optionalPhone = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, ''))
  .refine((v) => v === '' || /^01\d{9}$/.test(v), 'Use an 11-digit mobile number starting with 01')
  .transform((v) => (v === '' ? null : v))
  .nullable();
