import { Env } from '@/config/env';

/** Address of a profile photo. The server sends "/api/photos/…"; anything that is not a web address is ignored. */
export function photoUri(photo?: string | null) {
  if (!photo) return null;
  if (photo.startsWith('/api/')) return Env.apiUrl + photo;
  return /^https:\/\//.test(photo) ? photo : null;
}
