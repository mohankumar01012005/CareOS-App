import type { Href } from 'expo-router';

import type { SharedItem } from '@/api/chat.api';
import { uploaderId, type CareDocument } from '@/api/documents.api';
import type { VitalReading } from '@/api/health.api';
import type { Note } from '@/api/notes.api';
import type { TaskDetail } from '@/api/tasks.api';
import type { Medication } from '@/api/today.api';
import type { DoctorVisit } from '@/api/visits.api';
import type { Permissions } from '@/constants/roles';
import { shareDocument, shareMedicine, shareNote, shareReading, shareTask, shareVisit } from '@/features/chat/shared';
import { isVitalTab } from '@/features/health/labels';
import { personId } from '@/features/visits/visits';

/** Everything in a list that can be held for its menu. */
export type Entry =
  | { kind: 'MEDICINE'; record: Medication }
  | { kind: 'TASK'; record: TaskDetail }
  | { kind: 'NOTE'; record: Note }
  | { kind: 'VISIT'; record: DoctorVisit }
  | { kind: 'DOCUMENT'; record: CareDocument }
  | { kind: 'READING'; record: VitalReading };

/** What this person may do with it. The server checks the same again. */
export type EntryRights = { shared: SharedItem; canShare: boolean; edit: Href | null; canDelete: boolean };

export function entryRights({ kind, record }: Entry, can: Permissions, me?: string): EntryRights {
  const mine = (person?: Parameters<typeof personId>[0]) => !!me && personId(person) === me;
  const may = (allowed: boolean, page: Href) => (allowed ? page : null);
  switch (kind) {
    case 'MEDICINE': {
      const shared = shareMedicine(record);
      const allowed = can.manageMedicines && (record.status === 'ACTIVE' || record.status === 'PAUSED');
      return { shared, canShare: true, edit: may(allowed, { pathname: '/medicine/add', params: { id: shared.id ?? '' } }), canDelete: allowed };
    }
    case 'TASK': {
      const own = mine(record.createdBy);
      const edit = may(can.addTask || own, { pathname: '/task/[id]', params: { id: record.id, edit: '1' } });
      return { shared: shareTask(record), canShare: true, edit, canDelete: can.deleteAnyTask || own };
    }
    case 'NOTE': {
      const allowed = can.deleteAnyNote || mine(record.author);
      return { shared: shareNote(record), canShare: true, edit: may(allowed, { pathname: '/note/add', params: { id: record.id } }), canDelete: allowed };
    }
    case 'VISIT': {
      const edit = may(can.planVisit, { pathname: '/visit/add', params: { id: record.id } });
      return { shared: shareVisit(record), canShare: true, edit, canDelete: can.deleteAnyVisit || mine(record.createdBy) };
    }
    case 'DOCUMENT': {
      const allowed = can.manageDocuments || (!!me && uploaderId(record) === me);
      // A chat can have people in it who may not see this document.
      const canShare = record.privacyLevel === 'CIRCLE_WIDE';
      return { shared: shareDocument(record), canShare, edit: may(allowed, { pathname: '/documents/add', params: { id: record.id } }), canDelete: allowed };
    }
    case 'READING': {
      const allowed = can.editBaseline || mine(record.recordedBy);
      const { vitalType: type, measurements } = record;
      // The form knows °F and kg only.
      const known = isVitalTab(type) && measurements.temperatureUnit !== 'C' && measurements.weightUnit !== 'lbs';
      const edit = may(allowed && known, { pathname: '/health/record', params: { type, id: record.id, values: JSON.stringify(measurements) } });
      return { shared: shareReading(record), canShare: true, edit, canDelete: allowed };
    }
  }
}
