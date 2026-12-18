import { Env } from '@/config/env';

import { ApiError, SESSION_ENDED_CODES } from './errors';
import { tokenStorage, type Tokens } from './token-storage';

/**
 * CareOS API client.
 *
 * - Adds `Authorization: Bearer <accessToken>` to authenticated requests.
 * - On 401 AUTH_TOKEN_EXPIRED: refreshes tokens once (shared by all waiting requests) and retries.
 * - If refresh fails: clears tokens and notifies the app (→ login screen).
 * - 403 is never treated as a login problem; it means "your role can't do this".
 * - Every failure is thrown as ApiError.
 *
 * Backend responses look like `{ success, data, message?, code? }`; we return `data`.
 */

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type RequestOptions = {
  method?: HttpMethod;
  body?: unknown;
  /** Defaults to true. Set false for login/register/health. */
  auth?: boolean;
  query?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  /** Override the default timeout, e.g. for file uploads on slow networks. */
  timeoutMs?: number;
};

type ApiEnvelope<T> = {
  success: boolean;
  data?: T;
  message?: string;
  code?: string;
  errors?: { field: string; message: string }[];
};

// ---------------------------------------------------------------------------
// Session-expired listener (the auth store subscribes to this in M1)
// ---------------------------------------------------------------------------

type Listener = () => void;
const sessionExpiredListeners = new Set<Listener>();

export function onSessionExpired(listener: Listener) {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

// ---------------------------------------------------------------------------
// Low-level fetch with timeout and error normalisation
// ---------------------------------------------------------------------------

function buildUrl(path: string, query?: RequestOptions['query']) {
  const url = `${Env.apiUrl}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return params ? `${url}?${params}` : url;
}

type MinimalResponse = { ok: boolean; status: number; json(): Promise<unknown> };

/**
 * File uploads go through React Native's XMLHttpRequest, not fetch.
 * Expo SDK 58 replaces global fetch with expo/fetch, which does not accept React Native's
 * { uri, name, type } file parts; XHR still does and streams the file natively.
 */
function sendFormWithXhr(
  url: string,
  method: string,
  headers: Record<string, string>,
  form: FormData,
  signal: AbortSignal,
): Promise<MinimalResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [key, value] of Object.entries(headers)) xhr.setRequestHeader(key, value);
    xhr.onload = () => {
      const text = xhr.responseText;
      resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, json: async () => JSON.parse(text) });
    };
    xhr.onerror = () => reject(new Error('Network request failed'));
    xhr.onabort = () => reject(new Error('Aborted'));
    signal.addEventListener('abort', () => xhr.abort());
    xhr.send(form);
  });
}

async function rawRequest<T>(
  path: string,
  { method = 'GET', body, query, signal, timeoutMs }: RequestOptions,
  accessToken?: string,
): Promise<ApiEnvelope<T>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs ?? Env.requestTimeoutMs);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort);

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined && !isFormData) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  let response: MinimalResponse;
  try {
    const url = buildUrl(path, query);
    response = isFormData
      ? await sendFormWithXhr(url, method, headers, body as FormData, controller.signal)
      : await fetch(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
  } catch (cause) {
    if (__DEV__) console.warn(`[api] ${method} ${path} failed:`, cause);
    const timedOut = controller.signal.aborted && !signal?.aborted;
    throw new ApiError(0, timedOut ? 'TIMEOUT' : 'NETWORK_ERROR', timedOut ? 'Request timed out' : 'Network request failed');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onExternalAbort);
  }

  let json: ApiEnvelope<T> | null = null;
  try {
    json = (await response.json()) as ApiEnvelope<T>;
  } catch {
    // Non-JSON response (e.g. proxy error page)
  }

  if (!response.ok || !json || json.success === false) {
    throw new ApiError(
      response.status,
      json?.code ?? (response.status >= 500 ? 'INTERNAL_ERROR' : 'UNKNOWN_ERROR'),
      json?.message ?? `Request failed with status ${response.status}`,
      json?.errors,
      json?.data,
    );
  }

  return json;
}

// ---------------------------------------------------------------------------
// Token refresh — single flight
// ---------------------------------------------------------------------------

let refreshPromise: Promise<Tokens> | null = null;

async function endSession() {
  await tokenStorage.clear();
  sessionExpiredListeners.forEach((l) => l());
}

function refreshTokens(): Promise<Tokens> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const current = await tokenStorage.get();
      if (!current) throw new ApiError(401, 'SESSION_EXPIRED', 'No refresh token');
      const res = await rawRequest<{ tokens: Tokens }>('/api/auth/refresh', {
        method: 'POST',
        body: { refreshToken: current.refreshToken },
      });
      const tokens = res.data?.tokens;
      if (!tokens) throw new ApiError(401, 'SESSION_EXPIRED', 'Refresh returned no tokens');
      await tokenStorage.set({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
      return tokens;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Full envelope (use when you need `count`, `message` etc.). */
export async function apiRequestRaw<T>(path: string, options: RequestOptions = {}): Promise<ApiEnvelope<T>> {
  const needsAuth = options.auth !== false;
  if (!needsAuth) return rawRequest<T>(path, options);

  const tokens = await tokenStorage.get();
  if (!tokens) {
    throw new ApiError(401, 'SESSION_EXPIRED', 'Not logged in');
  }

  try {
    return await rawRequest<T>(path, options, tokens.accessToken);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401 || error.code !== 'AUTH_TOKEN_EXPIRED') {
      if (error instanceof ApiError && error.status === 401 && SESSION_ENDED_CODES.has(error.code)) {
        await endSession();
      }
      throw error;
    }
  }

  // Access token expired → refresh once, then retry.
  let fresh: Tokens;
  try {
    fresh = await refreshTokens();
  } catch (refreshError) {
    // Only log out if the server rejected the refresh token — not when the phone is offline.
    if (refreshError instanceof ApiError && !refreshError.isNetworkError) {
      await endSession();
      throw new ApiError(401, 'SESSION_EXPIRED', 'Session expired');
    }
    throw refreshError;
  }
  return rawRequest<T>(path, options, fresh.accessToken);
}

/** Returns just `data` from the backend response. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await apiRequestRaw<T>(path, options);
  return res.data as T;
}
