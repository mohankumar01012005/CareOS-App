/**
 * App configuration from `.env` (see `.env.example`).
 * Only `EXPO_PUBLIC_*` variables reach the app, and they are visible to anyone with the app,
 * so never put secrets here.
 */

const rawApiUrl = process.env.EXPO_PUBLIC_API_URL;

if (!rawApiUrl && __DEV__) {
  console.warn(
    '[CareOS] EXPO_PUBLIC_API_URL is not set. Copy .env.example to .env and set your backend URL.',
  );
}

export const Env = {
  /** Backend base URL without trailing slash, e.g. http://192.168.1.5:5000 */
  apiUrl: (rawApiUrl ?? 'http://localhost:5000').replace(/\/+$/, ''),
  /** Request timeout. Generous because many users are on 2G/3G. */
  requestTimeoutMs: Number(process.env.EXPO_PUBLIC_REQUEST_TIMEOUT_MS ?? 20000),
  /** Optional web app address (no trailing slash). When set, invite links shared on WhatsApp open the web page. */
  webUrl: (process.env.EXPO_PUBLIC_WEB_URL ?? '').replace(/\/+$/, ''),
  /** Optional address shown as "Write to us" on the Terms & Privacy screen. Hidden when empty. */
  supportEmail: (process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? '').trim(),
} as const;
