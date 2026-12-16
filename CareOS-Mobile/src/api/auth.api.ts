import { apiRequest } from './client';
import { tokenStorage, type Tokens } from './token-storage';

export type User = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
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

/** GET /api/auth/me — current user, used on app start to confirm the session is still valid. */
export async function getMe() {
  const data = await apiRequest<{ user: User }>('/api/auth/me');
  return data.user;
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
