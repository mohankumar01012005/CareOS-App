/** Sections the server counts changes for (GET /api/care-circles/:id/changes). */
export type Changes = Partial<Record<'circle' | 'tasks' | 'medications' | 'notes' | 'documents' | 'health' | 'sos' | 'visits' | 'chat' | 'expenses' | 'routine' | 'checkin' | 'calls', number>>;
export type Section = keyof Changes;

/** Saved data of a patient sits under ['today', circleId, <name>]: which names belong to which section. */
const TODAY_NAMES: Partial<Record<Section, string[]>> = {
  tasks: ['tasks', 'task-list', 'task'],
  medications: ['schedule', 'medications', 'medicine', 'brief'],
  notes: ['notes', 'note', 'notes-summary', 'handover', 'brief'],
  health: ['vitals', 'trends', 'alerts', 'alert', 'baseline', 'brief'],
};

export function changedSections(before: Changes, after: Changes) {
  return (Object.keys(after) as Section[]).filter((s) => after[s] !== before[s]);
}

/** Does this saved data belong to a changed section of this patient? */
export function isAffected(queryKey: readonly unknown[], circleId: string, sections: Section[]) {
  const [group, id, name] = queryKey;
  if (group === 'circles') return sections.includes('circle');
  if (id !== circleId) return false;
  if (group === 'docs') return sections.includes('documents');
  if (group === 'sos') return sections.includes('sos');
  if (group === 'visits') return sections.includes('visits');
  if (group === 'routine') return sections.includes('routine');
  if (group === 'checkin') return sections.includes('checkin');
  if (group === 'emergency-card') return (['circle', 'medications', 'documents'] as const).some((s) => sections.includes(s));
  if (group === 'expenses') return sections.includes('expenses');
  if (group === 'calls') return sections.includes('calls');
  if (group === 'chat') return sections.includes('chat');
  return group === 'today' && sections.some((s) => TODAY_NAMES[s]?.includes(String(name)));
}
