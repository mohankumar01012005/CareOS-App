import type { AuthResult } from './auth.api';
import { apiRequest } from './client';

/** Log in with Google or Facebook. The browser brings back a ticket; it only works together with the secret from start. */

export type SocialProvider = 'google' | 'facebook';

export type SocialProof = { ticket: string; secret: string };

/**
 * What is still missing: a new person gives a name and agrees, an existing account asks for its password once.
 * Facebook does not always have an email.
 */
export type SocialStep = { next: 'register'; name: string; email: string | null } | { next: 'link'; email: string };

export type SocialAnswer = SocialStep | (AuthResult & { next?: undefined });

/** POST /api/auth/<provider>/start — the page of Google or Facebook, which comes back to `returnTo`. */
export function startSocial(provider: SocialProvider, returnTo: string) {
  return apiRequest<{ url: string; secret: string }>(`/api/auth/${provider}/start`, { method: 'POST', auth: false, body: { returnTo } });
}

/** POST /api/auth/<provider>/exchange */
export function exchangeSocial(provider: SocialProvider, proof: SocialProof) {
  return apiRequest<SocialAnswer>(`/api/auth/${provider}/exchange`, { method: 'POST', auth: false, body: proof });
}

/** POST /api/auth/<provider>/register */
export function registerWithSocial(provider: SocialProvider, input: SocialProof & { name: string; termsVersion: string }) {
  return apiRequest<SocialAnswer>(`/api/auth/${provider}/register`, { method: 'POST', auth: false, body: input });
}

/** POST /api/auth/<provider>/link — connect it to my account that has a password. */
export function linkSocial(provider: SocialProvider, input: SocialProof & { password: string }) {
  return apiRequest<SocialAnswer>(`/api/auth/${provider}/link`, { method: 'POST', auth: false, body: input });
}
