import { apiRequest } from './client';

/** Backend document categories, in the order shown on the Documents grid (kit screen 11). */
export const DOC_CATEGORIES = [
  'INSURANCE',
  'PRESCRIPTION',
  'LAB_REPORT',
  'DISCHARGE_SUMMARY',
  'GOVERNMENT_ID',
  'LEGAL_FINANCIAL',
  'OTHER',
] as const;
export type DocCategory = (typeof DOC_CATEGORIES)[number];

/** Who can see a document. EMERGENCY_SOS exists on the backend but the app uses the emergency switch instead. */
export const PRIVACY_CHOICES = ['CIRCLE_WIDE', 'FAMILY_ONLY', 'DOCTOR_AND_CARETAKERS', 'CARETAKERS_ONLY', 'PERSONAL'] as const;
export type PrivacyLevel = (typeof PRIVACY_CHOICES)[number] | 'EMERGENCY_SOS';

export type CareDocument = {
  /** Number of edits so far; sent back when saving an edit so nobody overwrites a newer one. */
  editVersion?: number;
  id: string;
  title: string;
  description?: string | null;
  category: DocCategory;
  privacyLevel: PrivacyLevel;
  documentNumber?: string | null;
  /** YYYY-MM-DD */
  issuedDate?: string | null;
  /** YYYY-MM-DD */
  expiryDate?: string | null;
  isEmergencyAccessible: boolean;
  version?: number;
  fileName?: string | null;
  originalFileName?: string | null;
  mimeType?: string | null;
  fileType?: string | null;
  fileSizeBytes?: number | null;
  uploadedBy?: { id?: string; _id?: string; name?: string } | string | null;
  createdAt: string;
};

export type DocMeta = {
  title: string;
  category: DocCategory;
  privacyLevel: (typeof PRIVACY_CHOICES)[number];
  isEmergencyAccessible: boolean;
  documentNumber?: string;
  issuedDate?: string;
  expiryDate?: string;
  /** The doctor visit this paper is from. */
  visitId?: string;
};

/** A file picked from the camera or the phone's storage. */
export type PickedFile = { uri: string; name: string; mimeType: string; size?: number };

export type ExpiringDocs = {
  windowDays: number;
  expiringCount: number;
  expiredCount: number;
  expiringDocuments: CareDocument[];
  expiredDocuments: CareDocument[];
};

export type DownloadLink = { downloadUrl: string; fileName?: string; contentType?: string; expiresAt?: string | null };

const base = (circleId: string) => `/api/care-circles/${circleId}/documents`;

/** GET /documents — already filtered by the backend to what my role may see. */
export async function listDocuments(circleId: string, category?: DocCategory, visit?: string) {
  const data = await apiRequest<{ documents: CareDocument[] }>(base(circleId), { query: { category, visit, limit: 100 } });
  return data.documents ?? [];
}

/** GET /documents/emergency — documents marked "show in emergency". */
export async function listEmergencyDocuments(circleId: string) {
  const data = await apiRequest<{ documents: CareDocument[] }>(`${base(circleId)}/emergency`);
  return data.documents ?? [];
}

/** GET /documents/expiring — expiring within `days` and already expired. */
export function getExpiringDocuments(circleId: string, days = 30) {
  return apiRequest<ExpiringDocs>(`${base(circleId)}/expiring`, { query: { days } });
}

/** POST /documents/upload — multipart upload; the backend stores the file encrypted. */
export async function uploadDocument(circleId: string, file: PickedFile, meta: DocMeta) {
  const form = new FormData();
  // React Native's FormData takes { uri, name, type } for files (sent via XHR in client.ts).
  form.append('file', { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
  form.append('title', meta.title);
  form.append('category', meta.category);
  form.append('privacyLevel', meta.privacyLevel);
  form.append('isEmergencyAccessible', String(meta.isEmergencyAccessible));
  if (meta.documentNumber) form.append('documentNumber', meta.documentNumber);
  if (meta.issuedDate) form.append('issuedDate', meta.issuedDate);
  if (meta.expiryDate) form.append('expiryDate', meta.expiryDate);
  if (meta.visitId) form.append('visitId', meta.visitId);
  const data = await apiRequest<{ document: CareDocument }>(`${base(circleId)}/upload`, {
    method: 'POST',
    body: form,
    timeoutMs: 120_000, // photos take a while on 2G/3G
  });
  return data.document;
}

export async function getDocument(circleId: string, docId: string) {
  const data = await apiRequest<{ document: CareDocument }>(`${base(circleId)}/${docId}`);
  return data.document;
}

/** GET /documents/:id/download — a short-lived link to open the file. */
export function getDownloadLink(circleId: string, docId: string) {
  return apiRequest<DownloadLink>(`${base(circleId)}/${docId}/download`, { query: { inline: 'true' } });
}

/** PATCH /documents/:id — uploader or caretakers. */
export async function updateDocument(circleId: string, docId: string, patch: Partial<DocMeta> & { editVersion?: number }) {
  const data = await apiRequest<{ document: CareDocument }>(`${base(circleId)}/${docId}`, {
    method: 'PATCH',
    body: { ...patch, issuedDate: patch.issuedDate || undefined, expiryDate: patch.expiryDate || undefined },
  });
  return data.document;
}

/** DELETE /documents/:id — uploader or caretakers. */
export function deleteDocument(circleId: string, docId: string) {
  return apiRequest<unknown>(`${base(circleId)}/${docId}`, { method: 'DELETE' });
}

export function uploaderId(doc: CareDocument): string | null {
  const u = doc.uploadedBy;
  if (!u) return null;
  return typeof u === 'string' ? u : (u.id ?? u._id ?? null);
}
