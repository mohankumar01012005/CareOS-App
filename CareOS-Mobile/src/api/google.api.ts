import type { AuthResult } from './auth.api';
import { apiRequest } from './client';

/** Log in with Google. The browser brings back a ticket; it only works together with the secret from start. */

export type GoogleProof = { ticket: string; secret: string };

/** What is still missing: a new person gives a name and agrees, an existing account asks for its password once. */
export type GoogleStep = { next: 'register'; name: string; email: string } | { next: 'link'; email: string };

export type GoogleAnswer = GoogleStep | (AuthResult & { next?: undefined });

/** POST /api/auth/google/start — Google's page, which comes back to `returnTo`. */
export function startGoogle(returnTo: string) {
  return apiRequest<{ url: string; secret: string }>('/api/auth/google/start', { method: 'POST', auth: false, body: { returnTo } });
}

/** POST /api/auth/google/exchange */
export function exchangeGoogle(proof: GoogleProof) {
  return apiRequest<GoogleAnswer>('/api/auth/google/exchange', { method: 'POST', auth: false, body: proof });
}

/** POST /api/auth/google/register */
export function registerWithGoogle(input: GoogleProof & { name: string; termsVersion: string }) {
  return apiRequest<GoogleAnswer>('/api/auth/google/register', { method: 'POST', auth: false, body: input });
}

/** POST /api/auth/google/link — connect Google to my account that has a password. */
export function linkGoogle(input: GoogleProof & { password: string }) {
  return apiRequest<GoogleAnswer>('/api/auth/google/link', { method: 'POST', auth: false, body: input });
}
