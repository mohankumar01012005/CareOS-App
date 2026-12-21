import type { IconName } from '@/components/ui/Icon';

/** Role names exactly as the backend uses them. Shown to users only via `roles.<ROLE>` translations. */
export const ROLES = [
  'MAIN_CARETAKER',
  'SUB_CARETAKER',
  'FAMILY_MEMBER',
  'CARE_RECEIVER',
  'PAID_DOCTOR',
  'PAID_CARETAKER',
] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_ICONS: Record<Role, IconName> = {
  MAIN_CARETAKER: 'star',
  SUB_CARETAKER: 'person',
  FAMILY_MEMBER: 'familyRestroom',
  CARE_RECEIVER: 'heart',
  PAID_DOCTOR: 'doctor',
  PAID_CARETAKER: 'helper',
};

const CARETAKERS: readonly Role[] = ['MAIN_CARETAKER', 'SUB_CARETAKER'];
const VISIT_PLANNERS: readonly Role[] = ['MAIN_CARETAKER', 'SUB_CARETAKER', 'FAMILY_MEMBER'];
const MEDICINE_MANAGERS: readonly Role[] = ['MAIN_CARETAKER', 'SUB_CARETAKER', 'PAID_DOCTOR'];

/**
 * What a role is allowed to do — used to *hide* buttons the user can't use.
 * The backend still enforces every rule; this only keeps the UI honest.
 * Mirrors `docs/MOBILE_BACKEND_INTEGRATION_GUIDE.md` §3.4 and §5.3.
 */
export function getPermissions(role: Role | null | undefined) {
  const is = (roles: readonly Role[]) => !!role && roles.includes(role);
  return {
    /** Invite people, change roles, remove members. */
    manageMembers: role === 'MAIN_CARETAKER',
    /** Edit the patient's details, emergency contact and group name. */
    editPatient: is(CARETAKERS),
    /** Add, change or remove the patient's photo: the main caretaker, or the patient on their own phone. */
    changePatientPhoto: role === 'MAIN_CARETAKER' || role === 'CARE_RECEIVER',
    addTask: is(CARETAKERS),
    deleteAnyTask: is(CARETAKERS),
    completeTask: !!role && role !== 'CARE_RECEIVER',
    manageMedicines: is(MEDICINE_MANAGERS),
    recordDose: !!role && role !== 'CARE_RECEIVER',
    addNote: !!role && role !== 'CARE_RECEIVER',
    /** Pin a note to the top (backend: caretakers & doctors). */
    pinNote: is(MEDICINE_MANAGERS),
    deleteAnyNote: is(CARETAKERS),
    recordVitals: !!role && role !== 'CARE_RECEIVER',
    editBaseline: is(MEDICINE_MANAGERS),
    /** Edit / delete any document (uploaders can always change their own). */
    manageDocuments: is(CARETAKERS),
    /** Any member except the patient can add documents. */
    uploadDocument: !!role && role !== 'CARE_RECEIVER',
    /** Plan, change or cancel a doctor visit. */
    planVisit: is(VISIT_PLANNERS),
    /** Tick things off, add a question, write what the doctor said. */
    helpVisit: !!role && role !== 'CARE_RECEIVER',
    deleteAnyVisit: is(CARETAKERS),
    /** Elder / patient: simple read-only experience. */
    isReadOnly: role === 'CARE_RECEIVER',
  };
}

export type Permissions = ReturnType<typeof getPermissions>;
