import { z } from 'zod';

/**
 * Optional phone number. Spaces, dashes, dots and brackets are removed; an empty string clears
 * the field (null). Two forms are stored:
 * - Bangladeshi mobile as "01XXXXXXXXX" (11 digits; a leading +88 or 88 is dropped),
 * - international number in E.164 form: "+" then 8 to 15 digits, first digit not 0 ("+4915123456789").
 */
export const optionalPhone = z
  .string()
  .transform((v) => v.replace(/[\s\-.()]/g, '').replace(/^\+?88(?=01\d{9}$)/, ''))
  .refine(
    (v) => v === '' || /^01\d{9}$/.test(v) || /^\+[1-9]\d{7,14}$/.test(v),
    'Use a Bangladeshi mobile (01...) or an international number starting with +',
  )
  .transform((v) => (v === '' ? null : v))
  .nullable();
