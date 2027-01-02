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
const CARETAKERS_AND_PATIENT: readonly Role[] = [...CARETAKERS, 'CARE_RECEIVER'];
const VISIT_PLANNERS: readonly Role[] = [...CARETAKERS_AND_PATIENT, 'FAMILY_MEMBER'];
const CARETAKERS_AND_DOCTOR: readonly Role[] = [...CARETAKERS, 'PAID_DOCTOR'];
const MEDICINE_MANAGERS: readonly Role[] = [...CARETAKERS_AND_DOCTOR, 'CARE_RECEIVER'];

/**
 * What a role is allowed to do — used to *hide* buttons the user can't use.
 * The backend still enforces every rule; this only keeps the UI honest.
 * Mirrors `docs/MOBILE_BACKEND_INTEGRATION_GUIDE.md` §3.4 and §5.3.
 *
 * The patient can do everything they may need when they are alone, for example at a hospital. Three things stay
 * with the caretakers: who is in the family, the limits that alert the family, and what other people wrote.
 */
export function getPermissions(role: Role | null | undefined) {
  const is = (roles: readonly Role[]) => !!role && roles.includes(role);
  return {
    /** Invite people, change roles, remove members. */
    manageMembers: role === 'MAIN_CARETAKER',
    /** Edit the patient's details, emergency contact and group name. */
    editPatient: is(CARETAKERS_AND_PATIENT),
    /** Add, change or remove the patient's photo: the main caretaker, or the patient on their own phone. */
    changePatientPhoto: role === 'MAIN_CARETAKER' || role === 'CARE_RECEIVER',
    addTask: is(CARETAKERS_AND_PATIENT),
    deleteAnyTask: is(CARETAKERS),
    completeTask: !!role,
    /** Add, change, stop, refill. The caretakers get a message when the patient does it. */
    manageMedicines: is(MEDICINE_MANAGERS),
    recordDose: !!role,
    addNote: !!role,
    /** Pin a note to the top (backend: caretakers & doctors). */
    pinNote: is(CARETAKERS_AND_DOCTOR),
    deleteAnyNote: is(CARETAKERS),
    recordVitals: !!role,
    /** The patient's normal ranges. They decide when the family is alerted. */
    editBaseline: is(CARETAKERS_AND_DOCTOR),
    /** Edit / delete any document (uploaders can always change their own). */
    manageDocuments: is(CARETAKERS),
    uploadDocument: !!role,
    /** Plan, change or cancel a doctor visit. */
    planVisit: is(VISIT_PLANNERS),
    /** Tick things off, add a question, write what the doctor said. */
    helpVisit: !!role,
    deleteAnyVisit: is(CARETAKERS),
    /** Who paid what, and who owes whom: not for paid helpers and doctors. */
    seeExpenses: is(VISIT_PLANNERS),
    /** Reminder times for meals, water and the rest of the daily routine. Who marks it: features/routine/with-patient. */
    planRoutine: is(MEDICINE_MANAGERS),
    /** Make, renew and turn off the emergency QR card: only the patient decides that strangers may see their details. Everybody sees it. */
    changeEmergencyCard: role === 'CARE_RECEIVER',
    /** "I am OK today": only the patient taps it. */
    tellFamily: role === 'CARE_RECEIVER',
    /** Until when the family wants to hear from the patient each morning. */
    planCheckIn: is(CARETAKERS_AND_PATIENT),
    /** Say who is with the patient, for themselves too. */
    allowRoutine: is(CARETAKERS),
    /** Be in a call to everyone. Doctors are only called one to one, and call one to one. */
    callEveryone: !!role && role !== 'PAID_DOCTOR',
    /** "Seen" on a handover note is for the people who look after the patient. */
    acknowledgeNote: !!role && role !== 'CARE_RECEIVER',
  };
}

export type Permissions = ReturnType<typeof getPermissions>;
