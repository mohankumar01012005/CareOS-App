import type { CareDocument, DocCategory, PrivacyLevel } from '@/api/documents.api';
import type { IconName, PillTone } from '@/components/ui';
import { daysFromToday } from '@/utils/time';

/** One icon per category (kit screen 11 grid). */
export const CATEGORY_ICONS: Record<DocCategory, IconName> = {
  INSURANCE: 'insurance',
  PRESCRIPTION: 'prescription',
  LAB_REPORT: 'labReport',
  DISCHARGE_SUMMARY: 'clinicalNotes',
  GOVERNMENT_ID: 'idCard',
  LEGAL_FINANCIAL: 'legal',
  OTHER: 'folder',
};

export const PRIVACY_ICONS: Record<PrivacyLevel, IconName> = {
  CIRCLE_WIDE: 'group',
  FAMILY_ONLY: 'lock',
  DOCTOR_AND_CARETAKERS: 'doctor',
  CARETAKERS_ONLY: 'lock',
  PERSONAL: 'person',
  EMERGENCY_SOS: 'emergency',
};

/** Days before expiry when we start warning. */
export const EXPIRY_WARN_DAYS = 30;

export type ExpiryState = { kind: 'expired' | 'soon' | 'ok' | 'none'; days: number };

export function expiryState(doc: Pick<CareDocument, 'expiryDate'>): ExpiryState {
  if (!doc.expiryDate) return { kind: 'none', days: 0 };
  const days = daysFromToday(doc.expiryDate);
  if (days < 0) return { kind: 'expired', days: -days };
  if (days <= EXPIRY_WARN_DAYS) return { kind: 'soon', days };
  return { kind: 'ok', days };
}

export const EXPIRY_TONE: Record<ExpiryState['kind'], PillTone> = {
  expired: 'danger',
  soon: 'warning',
  ok: 'success',
  none: 'muted',
};

/** Is this file a picture (shown with a photo icon) or a document? */
export function isImage(doc: Pick<CareDocument, 'mimeType' | 'fileType'>) {
  return (doc.mimeType ?? doc.fileType ?? '').startsWith('image/');
}

/** "1.2 MB" / "350 KB" */
export function fileSize(bytes?: number | null) {
  if (!bytes) return null;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Typed "DD-MM-YYYY" → "YYYY-MM-DD" for the backend, or null if not a real date. */
export function toIsoDate(typed: string): string | null {
  const m = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(typed.trim());
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d || y < 1900 || y > 2200) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** "YYYY-MM-DD" → "DD-MM-YYYY" for editing. */
export function fromIsoDate(iso?: string | null) {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

/** Adds the dashes while typing digits: "27122026" → "27-12-2026". */
export function maskDate(raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}
