import { changedSections, isAffected } from '@/features/live/changes';

it('finds the sections that changed', () => {
  expect(changedSections({ tasks: 1, notes: 4 }, { tasks: 2, notes: 4, sos: 1 })).toEqual(['tasks', 'sos']);
  expect(changedSections({ tasks: 1 }, { tasks: 1 })).toEqual([]);
});

describe('what is loaded again', () => {
  const c = 'circle1';
  it('only the changed section of this patient', () => {
    expect(isAffected(['today', c, 'task-list', 'today'], c, ['tasks'])).toBe(true);
    expect(isAffected(['today', c, 'schedule', '2026-12-18'], c, ['tasks'])).toBe(false);
    expect(isAffected(['today', 'circle2', 'tasks'], c, ['tasks'])).toBe(false);
  });

  it('each section reaches its screens', () => {
    expect(isAffected(['today', c, 'medicine', 'm1', 'doses'], c, ['medications'])).toBe(true);
    expect(isAffected(['today', c, 'handover'], c, ['notes'])).toBe(true);
    expect(isAffected(['today', c, 'alerts'], c, ['health'])).toBe(true);
    expect(isAffected(['docs', c, 'list', ''], c, ['documents'])).toBe(true);
    expect(isAffected(['sos', c, 'open'], c, ['sos'])).toBe(true);
    expect(isAffected(['visits', c], c, ['visits'])).toBe(true);
    expect(isAffected(['visits', c], c, ['documents'])).toBe(false);
    expect(isAffected(['routine', c, 'day', '2026-12-29'], c, ['routine'])).toBe(true);
    expect(isAffected(['expenses', c, 'month', '2026-12'], c, ['expenses'])).toBe(true);
    expect(isAffected(['chat', c, 'with', 'all'], c, ['chat'])).toBe(true);
    expect(isAffected(['chat', c, 'list'], c, ['notes'])).toBe(false);
    expect(isAffected(['circles'], c, ['circle'])).toBe(true);
  });

  it('never unrelated data', () => {
    for (const key of [['changes', c], ['auth-options'], ['notifications']])
      expect(isAffected(key, c, ['circle', 'tasks', 'medications', 'notes', 'documents', 'health', 'sos'])).toBe(false);
  });
});
