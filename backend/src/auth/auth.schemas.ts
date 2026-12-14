import { z } from 'zod';
import { sessionSchema } from '../lists/sessions.js';

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    username: z
      .string()
      .trim()
      .min(3)
      .max(30)
      .regex(/^[a-zA-Z0-9_.]+$/, 'Only letters, numbers, dot and underscore'),
    email: z.email().trim().max(200),
    session: sessionSchema,
    departmentId: z.number().int().positive(),
    upazilaId: z.number().int().positive(),
    isGraduated: z.boolean().default(false),
    password: z.string().min(6).max(200),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  login: z.string().trim().min(1).max(200), // username or email
  password: z.string().min(1).max(200),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(200),
    newPassword: z.string().min(6).max(200),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
