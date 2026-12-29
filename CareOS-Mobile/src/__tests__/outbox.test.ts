import AsyncStorage from '@react-native-async-storage/async-storage';
import { onlineManager } from '@tanstack/react-query';

import { ApiError } from '@/api/errors';
import { createExpense, saveBill } from '@/api/expenses.api';
import { recordVital } from '@/api/health.api';
import { updateDoseLog } from '@/api/medicines.api';
import { addNoteFile, createNote } from '@/api/notes.api';
import { recordDose, type TodaySchedule, type TodayTasks } from '@/api/today.api';
import { dropFile } from '@/features/notes/files';
import { newEntryId, retryEntry, saveEntry, sendWaiting } from '@/features/outbox/outbox';
import { withDoses, withNotes, withReadings, withTodayTasks } from '@/features/outbox/overlay';
import { useOutbox, type Jobs, type OutboxEntry } from '@/features/outbox/store';
import { queryClient } from '@/lib/query-client';
import { useSessionStore } from '@/store/session-store';

jest.mock('@/api/today.api', () => ({ ...jest.requireActual('@/api/today.api'), recordDose: jest.fn() }));
jest.mock('@/api/medicines.api', () => ({ ...jest.requireActual('@/api/medicines.api'), updateDoseLog: jest.fn() }));
jest.mock('@/api/notes.api', () => ({ ...jest.requireActual('@/api/notes.api'), createNote: jest.fn(), addNoteFile: jest.fn() }));
jest.mock('@/api/expenses.api', () => ({ ...jest.requireActual('@/api/expenses.api'), createExpense: jest.fn(), saveBill: jest.fn() }));
jest.mock('@/api/health.api', () => ({ ...jest.requireActual('@/api/health.api'), recordVital: jest.fn() }));

const sendDose = jest.mocked(recordDose);
const changeDose = jest.mocked(updateDoseLog);
const sendNote = jest.mocked(createNote);
const sendFile = jest.mocked(addNoteFile);
const sendVital = jest.mocked(recordVital);

const me = { id: 'asha', name: 'Asha' };
const noInternet = new ApiError(0, 'NETWORK_ERROR', 'x');
const day = '2026-12-18';
const dose: Jobs['dose'] = { medicationId: 'm1', name: 'Metformin', slot: 'morning', scheduledDate: day, status: 'TAKEN', quantityTaken: 1 };
const note: Jobs['note'] = { content: 'Slept well', category: 'GENERAL', shift: 'night', urgency: 'NORMAL', noteDate: day };
const entries = () => useOutbox.getState().entries;
const login = (id: string | null) =>
  useSessionStore.setState({ status: id ? 'signedIn' : 'signedOut', user: id ? ({ ...me, id } as never) : null });
const settle = () => new Promise<void>((resolve) => setImmediate(() => resolve()));

let clock = Date.parse('2026-12-18T09:00:00Z');

beforeEach(() => {
  [sendDose, changeDose, sendNote, sendFile, sendVital, jest.mocked(dropFile)].forEach((m) => m.mockReset());
  // Each test starts an hour later, so a failed try in one test does not hold back the next.
  clock += 3600_000;
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  jest.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined);
  useOutbox.setState({ entries: [] });
  onlineManager.setOnline(true);
  login('asha');
});

describe('an expense without internet', () => {
  it('waits on the phone, and goes before the photo of its bill', async () => {
    const order: string[] = [];
    jest.mocked(createExpense).mockImplementation(async () => order.push('expense') as never);
    jest.mocked(saveBill).mockImplementation(async () => order.push('bill') as never);
    onlineManager.setOnline(false);
    const { id, queued } = await saveEntry('c1', 'expense', { amount: 100, category: 'TESTS', paidBy: 'asha', splitBetween: ['asha'], shares: null, date: day, note: null });
    await saveEntry('c1', 'expenseBill', { expenseId: id, fileName: 'b.jpg' });
    expect([queued, order]).toEqual([true, []]);
    onlineManager.setOnline(true);
    await sendWaiting();
    expect(order).toEqual(['expense', 'bill']);
    expect(createExpense).toHaveBeenCalledWith('c1', expect.objectContaining({ id, paidBy: 'asha' }));
    expect(saveBill).toHaveBeenCalledWith('c1', id, 'file:///notes/b.jpg');
    await settle();
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['expenses', 'c1'] });
    expect(dropFile).toHaveBeenCalledWith('b.jpg');
  });
});

describe('photos and voice messages of a note', () => {
  const voice = { kind: 'VOICE' as const, fileName: '1.m4a', mimeType: 'audio/mp4', durationSeconds: 5 };

  it('go after their note, and leave the phone once they are sent', async () => {
    const order: string[] = [];
    sendNote.mockImplementation(async () => order.push('note') as never);
    sendFile.mockImplementation(async () => order.push('file') as never);
    const { id } = await saveEntry('c1', 'note', note);
    await saveEntry('c1', 'noteFile', { noteId: id, ...voice });
    expect(order).toEqual(['note', 'file']);
    expect(sendFile).toHaveBeenCalledWith('c1', id, expect.objectContaining({ uri: 'file:///notes/1.m4a', durationSeconds: 5, id: expect.stringMatching(/^[0-9a-f]{24}$/) }));
    await settle();
    expect(entries()).toEqual([]);
    expect(dropFile).toHaveBeenCalledWith('1.m4a');
  });

  it('wait on the phone without internet, shown on their note', async () => {
    onlineManager.setOnline(false);
    const { id } = await saveEntry('c1', 'note', note);
    await saveEntry('c1', 'noteFile', { noteId: id, ...voice });
    expect(dropFile).not.toHaveBeenCalled();
    const shown = withNotes({ notes: [], total: 0 }, entries(), {}, me).notes;
    expect(shown).toHaveLength(1);
    expect(shown[0].files).toEqual([expect.objectContaining({ kind: 'VOICE', localName: '1.m4a' })]);
  });

  it('are kept and reported when the server refuses them', async () => {
    sendFile.mockRejectedValue(new ApiError(409, 'TOO_MANY_FILES', 'x'));
    await expect(saveEntry('c1', 'noteFile', { noteId: 'n1', ...voice })).rejects.toMatchObject({ code: 'TOO_MANY_FILES' });
    expect(entries()).toEqual([expect.objectContaining({ state: 'failed', reason: 'errors.tooManyFiles' })]);
    expect(dropFile).not.toHaveBeenCalled();
  });

  it('are not shown twice when the server already has them', async () => {
    onlineManager.setOnline(false);
    const { id } = await saveEntry('c1', 'noteFile', { noteId: 'n1', ...voice });
    const saved = { id: 'n1', ...note, createdAt: day, files: [{ id, kind: 'VOICE', mimeType: 'audio/mp4' }] } as never;
    expect(withNotes({ notes: [saved], total: 1 }, entries(), {}, me).notes[0].files).toHaveLength(1);
  });
});

describe('saving with internet', () => {
  it('sends straight away and keeps nothing', async () => {
    await expect(saveEntry('c1', 'dose', dose)).resolves.toMatchObject({ queued: false });
    expect(sendDose).toHaveBeenCalledWith('c1', 'm1', expect.objectContaining({ slot: 'morning', id: expect.stringMatching(/^[0-9a-f]{24}$/) }));
    expect(sendDose.mock.calls[0][2]).not.toHaveProperty('name');
    await settle();
    expect(entries()).toEqual([]);
  });

  it('gives the saved reading back', async () => {
    sendVital.mockResolvedValue({ id: 'v1' } as never);
    const body: Jobs['vital'] = { vitalType: 'OXYGEN_SATURATION', measurements: { spO2: 97 } };
    await expect(saveEntry('c1', 'vital', body)).resolves.toMatchObject({ queued: false, reading: { id: 'v1' } });
  });

  it('tells the user when the server refuses, and keeps nothing', async () => {
    sendDose.mockRejectedValue(new ApiError(409, 'DOSE_ALREADY_LOGGED', 'x'));
    await expect(saveEntry('c1', 'dose', dose)).rejects.toMatchObject({ code: 'DOSE_ALREADY_LOGGED' });
    expect(entries()).toEqual([]);
  });

  it('is on the phone before the first try, so closing the app loses nothing', async () => {
    let answer = () => {};
    sendDose.mockReturnValue(new Promise((resolve) => (answer = () => resolve({}))));
    const saving = saveEntry('c1', 'dose', dose);
    await settle();
    const saved = JSON.parse((await AsyncStorage.getItem('careos-outbox')) ?? '{}');
    expect(saved.state.entries).toHaveLength(1);
    answer();
    await saving;
  });
});

describe('saving without internet', () => {
  it('keeps the entry without trying, then sends it with the same id and the real time', async () => {
    onlineManager.setOnline(false);
    await expect(saveEntry('c1', 'note', note)).resolves.toMatchObject({ queued: true });
    expect(sendNote).not.toHaveBeenCalled();
    const [{ id, at }] = entries();

    clock += 7200_000;
    onlineManager.setOnline(true);
    await sendWaiting();
    expect(sendNote).toHaveBeenCalledWith('c1', { ...note, id, writtenAt: at });
    await settle();
    expect(entries()).toEqual([]);
  });

  it('keeps it after a lost reply and repeats the same id', async () => {
    sendNote.mockRejectedValueOnce(new ApiError(0, 'TIMEOUT', 'x'));
    await expect(saveEntry('c1', 'note', note)).resolves.toMatchObject({ queued: true });
    await sendWaiting();
    expect(sendNote.mock.calls[0]).toEqual(sendNote.mock.calls[1]);
  });

  it('does not wait again for each entry after one failed try', async () => {
    sendNote.mockRejectedValue(noInternet);
    const all = await Promise.all([1, 2, 3].map(() => saveEntry('c1', 'note', note)));
    expect(all.every((r) => r.queued)).toBe(true);
    expect(sendNote).toHaveBeenCalledTimes(1);
  });

  it('sends in order, and stops at the first failure', async () => {
    onlineManager.setOnline(false);
    await saveEntry('c1', 'dose', { ...dose, status: 'SKIPPED', skipReason: 'Asleep' });
    const skipId = entries()[0].id;
    await saveEntry('c1', 'dose', { ...dose, doseLogId: skipId });
    onlineManager.setOnline(true);

    sendDose.mockRejectedValueOnce(noInternet);
    await sendWaiting();
    expect(changeDose).not.toHaveBeenCalled();
    expect(entries().map((e) => e.state)).toEqual(['waiting', 'waiting']);

    await sendWaiting();
    expect(changeDose).toHaveBeenCalledWith('c1', skipId, expect.objectContaining({ status: 'TAKEN' }));
  });

  it('keeps a refused entry with the reason, and still sends the others', async () => {
    onlineManager.setOnline(false);
    await saveEntry('c1', 'dose', dose);
    await saveEntry('c1', 'note', note);
    onlineManager.setOnline(true);
    sendDose.mockRejectedValueOnce(new ApiError(409, 'DOSE_ALREADY_LOGGED', 'x'));
    await sendWaiting();
    await settle();
    expect(sendNote).toHaveBeenCalledTimes(1);
    expect(entries()).toEqual([expect.objectContaining({ kind: 'dose', state: 'failed', reason: 'errors.doseAlreadyLogged' })]);

    await retryEntry(entries()[0].id);
    await settle();
    expect(entries()).toEqual([]);
  });

  it('never sends one person’s entries as someone else', async () => {
    onlineManager.setOnline(false);
    await saveEntry('c1', 'note', note);
    onlineManager.setOnline(true);
    login(null);
    await sendWaiting();
    login('ravi');
    await sendWaiting();
    expect(sendNote).not.toHaveBeenCalled();
    login('asha');
    await sendWaiting();
    expect(sendNote).toHaveBeenCalledTimes(1);
  });

  it('keeps the entry when the login ended', async () => {
    onlineManager.setOnline(false);
    await saveEntry('c1', 'note', note);
    sendNote.mockRejectedValueOnce(new ApiError(401, 'SESSION_EXPIRED', 'x'));
    await sendWaiting();
    expect(entries()[0].state).toBe('waiting');
  });
});

it('makes ids the server accepts, all different', () => {
  const ids = Array.from({ length: 500 }, () => newEntryId());
  expect(ids.every((id) => /^[0-9a-f]{24}$/.test(id))).toBe(true);
  expect(new Set(ids).size).toBe(500);
});

describe('showing waiting entries on screen', () => {
  const entry = <K extends OutboxEntry['kind']>(kind: K, body: Jobs[K], extra: Partial<OutboxEntry> = {}) =>
    ({ id: 'e1', userId: 'asha', circleId: 'c1', at: '2026-12-18T09:00:00Z', kind, body, state: 'waiting', ...extra }) as OutboxEntry;
  const schedule: TodaySchedule = {
    date: day,
    summary: { totalScheduledCount: 2, totalCompletedCount: 0, totalSkippedCount: 0, pendingCount: 2, adherenceRate: 0 },
    timeline: {
      morning: {
        slot: 'morning',
        label: 'Morning',
        status: 'PENDING',
        items: ['m1', 'm2'].map((medicationId) => ({ medicationId, name: medicationId, isLogged: false, logStatus: 'PENDING' as const })),
      },
    },
  };
  const items = (s: TodaySchedule) => s.timeline.morning!.items;

  it('shows a dose as given by me and counts it', () => {
    const s = withDoses(schedule, [entry('dose', dose)], me);
    expect(items(s)[0]).toMatchObject({ isLogged: true, logStatus: 'TAKEN', doseLog: { id: 'e1', administeredBy: { name: 'Asha' } } });
    expect(items(s)[1].isLogged).toBe(false);
    expect(s.summary).toMatchObject({ totalCompletedCount: 1, pendingCount: 1 });
    expect(items(schedule)[0].isLogged).toBe(false);
  });

  it('follows skip, then give now', () => {
    const skip = entry('dose', { ...dose, status: 'SKIPPED', skipReason: 'Asleep' });
    const giveNow = entry('dose', { ...dose, doseLogId: 'e1' }, { id: 'e2' });
    const s = withDoses(schedule, [skip, giveNow], me);
    expect(items(s)[0].logStatus).toBe('TAKEN');
    expect(s.summary).toMatchObject({ totalCompletedCount: 1, totalSkippedCount: 0, pendingCount: 1 });
  });

  it('ignores refused entries and other days', () => {
    expect(withDoses(schedule, [entry('dose', dose, { state: 'failed' })], me)).toEqual(schedule);
    expect(withDoses(schedule, [entry('dose', { ...dose, scheduledDate: '2026-12-17' })], me)).toEqual(schedule);
  });

  it('shows a note once, even when the server already has it', () => {
    const feed = { notes: [], total: 0 };
    const mine = [entry('note', note)];
    expect(withNotes(feed, mine, {}, me).notes).toEqual([expect.objectContaining({ id: 'e1', content: 'Slept well', waiting: true })]);
    expect(withNotes(feed, mine, { urgency: 'URGENT' }, me).notes).toEqual([]);
    const saved = { notes: [{ ...note, id: 'e1', createdAt: day }], total: 1 };
    expect(withNotes(saved, mine, {}, me)).toEqual(saved);
  });

  it('marks a waiting reading as critical', () => {
    const body: Jobs['vital'] = { vitalType: 'BLOOD_PRESSURE', measurements: { systolic: 190, diastolic: 112 } };
    expect(withReadings([], [entry('vital', body)], 'BLOOD_PRESSURE', me)).toEqual([
      expect.objectContaining({ isAbnormal: true, alertSeverity: 'CRITICAL', abnormalReasons: ['HIGH'] }),
    ]);
  });

  it('shows the last mark on a task and counts it', () => {
    const task = { id: 't1', title: 'Walk', category: 'MOBILITY', priority: 'LOW', status: 'PENDING', dueDate: day } as const;
    const tasks = {
      date: day,
      summary: { totalCount: 1, completedCount: 0, pendingCount: 1, cancelledCount: 0, completionPercentage: 0 },
      timeline: { anytime: { slot: 'anytime', label: 'Anytime', items: [task] } },
    } as unknown as TodayTasks;
    const done = entry('taskStatus', { taskId: 't1', title: 'Walk', status: 'COMPLETED' });
    const open = entry('taskStatus', { taskId: 't1', title: 'Walk', status: 'PENDING' }, { id: 'e2' });
    expect(withTodayTasks(tasks, [done], me).summary).toMatchObject({ completedCount: 1, pendingCount: 0 });
    expect(withTodayTasks(tasks, [done, open], me).summary).toMatchObject({ completedCount: 0, pendingCount: 1 });
  });
});
