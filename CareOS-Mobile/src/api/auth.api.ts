import { apiRequest } from './client';
import { tokenStorage, type Tokens } from './token-storage';

export type User = {
  id: string;
  name: string;
  /** Null when the account was made with a phone number, or with a Facebook account that has no email. */
  email: string | null;
  phone?: string | null;
  /** Verified number this person can log in with. */
  loginPhone?: string | null;
  /** Can log in with Google. */
  googleLogin?: boolean;
  /** Can log in with Facebook. */
  facebookLogin?: boolean;
  /** False when the account was made with a phone number, Google or Facebook (older servers leave it out). */
  hasPassword?: boolean;
  /** Text me when a medicine stays unmarked. */
  smsReminders?: boolean;
  /** Sunday's email with the numbers of the week. */
  weeklyEmail?: boolean;
  profilePhoto?: string | null;
  /** When they last opened the app (only in the family list). */
  lastActiveAt?: string | null;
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

/** PATCH /api/auth/me — change my name, phone ("" clears it), SMS reminders or weekly email. */
export async function updateProfile(input: { name?: string; phone?: string; smsReminders?: boolean; weeklyEmail?: boolean }) {
  const data = await apiRequest<{ user: User }>('/api/auth/me', { method: 'PATCH', body: input });
  return data.user;
}

/** POST /api/auth/me/photo — a small JPEG; the people in my families see it. */
export async function saveProfilePhoto(uri: string) {
  const form = new FormData();
  // React Native's FormData takes { uri, name, type } for files (sent via XHR in client.ts).
  form.append('file', { uri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
  const data = await apiRequest<{ user: User }>('/api/auth/me/photo', { method: 'POST', body: form, timeoutMs: 60_000 });
  return data.user;
}

/** DELETE /api/auth/me/photo */
export async function removeProfilePhoto() {
  const data = await apiRequest<{ user: User }>('/api/auth/me/photo', { method: 'DELETE' });
  return data.user;
}

/** A family the main caretaker must hand over before deleting (HAND_OVER_FIRST). */
export type HandOverCircle = { id: string; name: string; patientName: string | null };

/**
 * DELETE /api/auth/me — delete my account. Confirm with the password, or if there is none with an SMS code or a new Google or Facebook login.
 * Families where I am alone are deleted; in shared families my records stay as "Deleted user".
 */
export function deleteAccount(
  proof:
    | { password: string }
    | { code: string }
    | { googleTicket: string; googleSecret: string }
    | { facebookTicket: string; facebookSecret: string },
) {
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
