import { apiRequest } from './client';
import { tokenStorage, type Tokens } from './token-storage';

export type User = {
  id: string;
  name: string;
  /** Null when the account was made with a phone number. */
  email: string | null;
  phone?: string | null;
  /** Verified number this person can log in with. */
  loginPhone?: string | null;
  /** False when the account was made with a phone number (older servers leave it out). */
  hasPassword?: boolean;
  /** Text me when a medicine stays unmarked. */
  smsReminders?: boolean;
  profilePhoto?: string | null;
  accountStatus?: 'active' | 'suspended' | 'pending';
};

export type AuthResult = {
  user: User;
  tokens: Tokens & { expiresIn?: string };
};

export type RegisterInput = {
  name: string;
  email: string;
  password: string;
  phone?: string;
  /** Terms & Privacy version the person ticked "I agree" for. */
  termsVersion: string;
};

/** POST /api/auth/login */
export function login(email: string, password: string) {
  return apiRequest<AuthResult>('/api/auth/login', {
    method: 'POST',
    auth: false,
    body: { email, password },
  });
}

/** POST /api/auth/register */
export function register(input: RegisterInput) {
  return apiRequest<AuthResult>('/api/auth/register', {
    method: 'POST',
    auth: false,
    body: { ...input, phone: input.phone || undefined },
  });
}

/** POST /api/auth/forgot-password — emails a 6-digit code if the email has an account. */
export function requestPasswordCode(email: string) {
  return apiRequest<{ expiresInMinutes: number; resendAfterSeconds: number }>('/api/auth/forgot-password', {
    method: 'POST',
    auth: false,
    body: { email },
    // Sending an email can take the server a while on top of a slow network.
    timeoutMs: 40_000,
  });
}

/** POST /api/auth/reset-password — sets the new password, logs out other devices and logs in here. */
export function resetPassword(input: { email: string; code: string; password: string }) {
  return apiRequest<AuthResult>('/api/auth/reset-password', { method: 'POST', auth: false, body: input });
}

/** GET /api/auth/me — current user, used on app start to confirm the session is still valid. */
export async function getMe() {
  const data = await apiRequest<{ user: User }>('/api/auth/me');
  return data.user;
}

/** PATCH /api/auth/me — change my name, phone ("" clears it) or SMS reminders. */
export async function updateProfile(input: { name?: string; phone?: string; smsReminders?: boolean }) {
  const data = await apiRequest<{ user: User }>('/api/auth/me', { method: 'PATCH', body: input });
  return data.user;
}

/** A family the main caretaker must hand over before deleting (HAND_OVER_FIRST). */
export type HandOverCircle = { id: string; name: string; patientName: string | null };

/**
 * DELETE /api/auth/me — delete my account. Confirm with the password, or with an SMS code if there is none.
 * Families where I am alone are deleted; in shared families my records stay as "Deleted user".
 */
export function deleteAccount(proof: { password: string } | { code: string }) {
  return apiRequest<{ deletedFamilies: number }>('/api/auth/me', { method: 'DELETE', body: proof });
}

/**
 * POST /api/auth/logout — revokes the refresh token on the server.
 * Best effort: logging out on the phone must work even with no internet.
 */
export async function logoutOnServer() {
  try {
    const tokens = await tokenStorage.get();
    if (!tokens) return;
    await apiRequest('/api/auth/logout', {
      method: 'POST',
      auth: false,
      body: { refreshToken: tokens.refreshToken },
    });
  } catch {
    // Ignore — the token will expire on its own.
  }
}
