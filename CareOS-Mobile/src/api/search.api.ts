import { apiRequest } from './client';
import type { CareDocument } from './documents.api';
import type { Note } from './notes.api';

export type FoundMedicine = {
  id: string;
  name: string;
  dosage?: string;
  form?: string;
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'DISCONTINUED';
  prescribedBy?: { doctorName?: string | null } | null;
};
export type FoundDocument = Pick<CareDocument, 'id' | 'title' | 'category' | 'documentNumber' | 'issuedDate' | 'createdAt'>;
export type SearchResults = { notes: Note[]; medications: FoundMedicine[]; documents: FoundDocument[] };

/** GET /search — only what my role may see. At most 20 of each kind. */
export function searchCircle(circleId: string, q: string) {
  return apiRequest<SearchResults>(`/api/care-circles/${circleId}/search`, { query: { q } });
}
