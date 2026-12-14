import { z } from 'zod';
import { optionalPhone } from '../common/phone.js';
import { COUNTRIES, DEGREES } from '../lists/countries.js';
import { sessionSchema } from '../lists/sessions.js';

/** Optional free text: trimmed, and an empty string clears the field (stored as null). */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable();

/** Optional link to a profile on one of the given sites (https only). Empty clears it. */
const socialUrl = (hosts: string[], site: string) =>
  optionalText(300).refine(
    (v) => {
      if (v === null) return true;
      try {
        const url = new URL(v);
        const host = url.hostname.replace(/^www\.|^m\./, '');
        return url.protocol === 'https:' && hosts.includes(host);
      } catch {
        return false;
      }
    },
    { message: `Must be an https link to ${site}` },
  );

const visibility = z.enum(['public', 'members', 'hidden']);

/** Every field is optional: the client sends what changed. */
export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    session: sessionSchema,
    departmentId: z.number().int().positive(),
    upazilaId: z.number().int().positive(),
    isGraduated: z.boolean(),

    photoUrl: z.url().max(500).nullable(), // checked against our Cloudinary account in the service
    bio: optionalText(1000),
    profession: optionalText(100),
    address: optionalText(300),
    country: z.enum(COUNTRIES).nullable(), // null clears it
    phone: optionalPhone,
    facebookUrl: socialUrl(['facebook.com', 'fb.com'], 'Facebook'),
    linkedinUrl: socialUrl(['linkedin.com'], 'LinkedIn'),

    emailVisibility: visibility,
    addressVisibility: visibility,
    phoneVisibility: visibility,
    facebookVisibility: visibility,
    linkedinVisibility: visibility,
    listedInDirectory: z.boolean(),
    theme: z.enum(['light', 'dark', 'system']),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

const year = z.number().int().min(1950).max(2100).nullable().default(null);

/** One education entry (Facebook style). */
export const educationSchema = z
  .object({
    institution: z.string().trim().min(2).max(150),
    degree: z.enum(DEGREES),
    subject: optionalText(100).default(null),
    startYear: year,
    endYear: year,
  })
  .refine((v) => !v.startYear || !v.endYear || v.endYear >= v.startYear, {
    message: 'Must not be before the start year',
    path: ['endYear'],
  });
export type EducationInput = z.infer<typeof educationSchema>;

export const deleteAccountSchema = z.object({
  password: z.string().min(1).max(200),
});
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
