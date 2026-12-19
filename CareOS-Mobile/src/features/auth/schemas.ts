import { z } from 'zod';

/**
 * Validation rules — kept identical to the backend (server/src/validators/auth.validator.js)
 * so users see the problem before sending. Messages are i18n keys.
 */

const name = z
  .string()
  .trim()
  .min(1, 'validation.nameRequired')
  .min(2, 'validation.nameTooShort')
  .max(100, 'validation.nameTooLong');

const email = z.string().trim().min(1, 'validation.emailRequired').email('validation.emailInvalid');

const newPassword = z
  .string()
  .min(1, 'validation.passwordRequired')
  .min(8, 'validation.passwordTooShort')
  .regex(/^(?=.*[A-Za-z])(?=.*\d)/, 'validation.passwordNeedsNumber');

/** Optional. Accepts Indian numbers with or without +91 and spaces/dashes. */
const phone = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\+?[0-9][0-9\s-]{8,15}$/.test(v), 'validation.phoneInvalid');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'validation.passwordRequired'),
});
export type LoginForm = z.infer<typeof loginSchema>;

export const registerSchema = z.object({ name, email, phone, password: newPassword });
export type RegisterForm = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'validation.codeInvalid'),
  password: newPassword,
});
export type ResetPasswordForm = z.infer<typeof resetPasswordSchema>;

/** Joining via invite: email comes from the invitation. */
export const inviteRegisterSchema = z.object({ name, phone, password: newPassword });
export type InviteRegisterForm = z.infer<typeof inviteRegisterSchema>;

/** "98765 43210", "098765…", "+91 98765…" → "+919876543210". Null when it is not an Indian mobile number. */
export function indianMobile(value: string): string | null {
  const match = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(value.replace(/[\s()-]/g, ''));
  return match ? `+91${match[1]}` : null;
}

/** "+919876543210" → "98765 43210" */
export function showMobile(phone: string) {
  return phone.replace(/^\+91(\d{5})(\d{5})$/, '$1 $2');
}

/** Remove spaces/dashes so the backend phone validator accepts it. */
export function cleanPhone(value: string) {
  return value.replace(/[\s-]/g, '');
}
