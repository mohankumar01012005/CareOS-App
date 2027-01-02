import { getPermissions, ROLES } from '@/constants/roles';

describe('role permissions', () => {
  it('only the main caretaker can manage the family', () => {
    for (const role of ROLES) {
      expect(getPermissions(role).manageMembers).toBe(role === 'MAIN_CARETAKER');
    }
  });

  it('the patient can do what they need alone; people, alert limits and what others wrote stay with the caretakers', () => {
    const p = getPermissions('CARE_RECEIVER');
    const no = Object.entries(p).filter(([, v]) => !v).map(([k]) => k);
    expect(no.sort()).toEqual(['acknowledgeNote', 'allowRoutine', 'deleteAnyNote', 'deleteAnyTask', 'deleteAnyVisit', 'editBaseline', 'manageDocuments', 'manageMembers', 'pinNote']);
  });

  it('only the family and the patient see what the care costs', () => {
    for (const role of ROLES) expect(getPermissions(role).seeExpenses).toBe(!role.startsWith('PAID_'));
  });

  it('a call to everyone is for all but the doctor', () => {
    for (const role of ROLES) expect(getPermissions(role).callEveryone).toBe(role !== 'PAID_DOCTOR');
  });

  it('a helper gives medicines, finishes work and writes notes, but cannot plan or manage', () => {
    const p = getPermissions('PAID_CARETAKER');
    expect(p.recordDose).toBe(true);
    expect(p.completeTask).toBe(true);
    expect(p.addNote).toBe(true);
    expect(p.recordVitals).toBe(true);
    expect(p.addTask).toBe(false);
    expect(p.manageMedicines).toBe(false);
    expect(p.editPatient).toBe(false);
  });

  it('a doctor manages medicines and the normal range, but not the family or tasks', () => {
    const p = getPermissions('PAID_DOCTOR');
    expect(p.manageMedicines).toBe(true);
    expect(p.editBaseline).toBe(true);
    expect(p.pinNote).toBe(true);
    expect(p.addTask).toBe(false);
    expect(p.editPatient).toBe(false);
  });

  it('a second caretaker plans like the main one but cannot manage people', () => {
    const p = getPermissions('SUB_CARETAKER');
    expect(p.addTask).toBe(true);
    expect(p.editPatient).toBe(true);
    expect(p.manageDocuments).toBe(true);
    expect(p.manageMembers).toBe(false);
  });

  it("only the main caretaker and the patient change the patient's photo", () => {
    expect(getPermissions('MAIN_CARETAKER').changePatientPhoto).toBe(true);
    expect(getPermissions('CARE_RECEIVER').changePatientPhoto).toBe(true);
    for (const role of ['SUB_CARETAKER', 'FAMILY_MEMBER', 'PAID_CARETAKER', 'PAID_DOCTOR'] as const) {
      expect(getPermissions(role).changePatientPhoto).toBe(false);
    }
  });

  it('no role means no rights', () => {
    const p = getPermissions(null);
    expect(Object.entries(p).filter(([, v]) => v === true)).toEqual([]);
  });
});
