import type { AuthResult, User } from './auth.api';
import { apiRequest } from './client';
import { ApiError } from './errors';

/** Log in with a phone number and an SMS code. `phone` is always "+91XXXXXXXXXX" (see indianMobile()). */

/** What this server can do. */
type AuthOptions = { phoneLogin: boolean; smsReminders?: boolean; weeklyEmail?: boolean; calls?: boolean };

/** GET /api/auth/options — older servers do not know this address: then there is no phone login. */
export async function getAuthOptions(): Promise<AuthOptions> {
  try {
    return await apiRequest<AuthOptions>('/api/auth/options', { auth: false });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { phoneLogin: false };
    throw error;
  }
}

/** POST /api/auth/phone/send-code */
export function sendPhoneCode(phone: string) {
  return apiRequest<{ expiresInMinutes: number; resendAfterSeconds: number }>('/api/auth/phone/send-code', {
    method: 'POST',
    auth: false,
    body: { phone },
    timeoutMs: 40_000,
  });
}

/** The number has no account yet: ask for a name, then registerWithPhone(). */
export type NewPhone = { isNew: true; signupToken: string; hasEmailAccount: boolean };

/** POST /api/auth/phone/verify */
export function verifyPhoneCode(phone: string, code: string) {
  return apiRequest<NewPhone | (AuthResult & { isNew?: undefined })>('/api/auth/phone/verify', {
    method: 'POST',
    auth: false,
    body: { phone, code },
  });
}

/** POST /api/auth/phone/register */
export function registerWithPhone(input: { signupToken: string; name: string; termsVersion: string }) {
  return apiRequest<AuthResult>('/api/auth/phone/register', { method: 'POST', auth: false, body: input });
}

/** POST /api/auth/phone/link — log in to my account with this number from now on. */
export async function linkPhone(phone: string, code: string) {
  return (await apiRequest<{ user: User }>('/api/auth/phone/link', { method: 'POST', body: { phone, code } })).user;
}

/** DELETE /api/auth/phone/link — only for accounts that also have a password. */
export async function unlinkPhone() {
  return (await apiRequest<{ user: User }>('/api/auth/phone/link', { method: 'DELETE' })).user;
}
