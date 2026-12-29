import { router } from 'expo-router';

import { openTarget } from '@/features/notifications/open-target';
import { useSessionStore } from '@/store/session-store';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));
const push = router.push as jest.Mock;
const navigate = router.navigate as jest.Mock;

const mine = ['c1', 'c2'];
const went = () => push.mock.calls[0]?.[0] ?? navigate.mock.calls[0]?.[0];

beforeEach(() => {
  push.mockClear();
  navigate.mockClear();
  useSessionStore.setState({ activeCircleId: 'c1' });
});

describe('Tapping a notification opens the right screen', () => {
  it.each([
    ['TASK_ASSIGNED', { taskId: 't1' }, { pathname: '/task/[id]', params: { id: 't1' } }],
    ['TASK_ASSIGNED', {}, '/tasks'],
    ['NOTE_URGENT', {}, '/notes'],
    ['VITAL_ABNORMAL', {}, '/health/alerts'],
    ['MEMBER_JOINED', {}, '/circle/members'],
    ['DOSE_MISSED', {}, '/medicines'],
    ['MEDICINE', {}, '/medicines'],
    ['MEDICINE', { screen: 'shopping' }, '/medicine/shopping'],
    ['MEDICINE', { medicineId: 'm1' }, { pathname: '/medicine/[id]', params: { id: 'm1' } }],
    ['MEDICINE_CHANGED', { medicineId: 'm1' }, { pathname: '/medicine/[id]', params: { id: 'm1' } }],
    ['EXPENSE_ADDED', { expenseId: 'e1' }, { pathname: '/expense/[id]', params: { id: 'e1' } }],
    ['EXPENSE_ADDED', {}, '/expenses'],
    ['ROUTINE', {}, '/routine'],
    ['WITH_PATIENT_ANSWER', {}, '/routine'],
    ['WITH_PATIENT_ASK', { personId: 'u2' }, { pathname: '/circle/members', params: { manage: 'u2' } }],
    ['STOCK_LOW', {}, '/medicine/shopping'],
    ['MEDICINE_NOTE', {}, { pathname: '/note/add', params: { category: 'MEDICATION_OBSERVATION' } }],
    ['VISIT_SOON', { visitId: 'v1' }, { pathname: '/visit/[id]', params: { id: 'v1' } }],
    ['VISIT_SOON', {}, '/visits'],
    ['VISIT_REQUEST', { visitId: 'v2' }, { pathname: '/visit/[id]', params: { id: 'v2' } }],
    ['VISIT_REPLY', { visitId: 'v3' }, { pathname: '/visit/[id]', params: { id: 'v3' } }],
    ['SOS', { sosId: 's1' }, { pathname: '/sos/[id]', params: { id: 's1' } }],
    ['SOS_OVER', { sosId: 's1' }, { pathname: '/sos/[id]', params: { id: 's1' } }],
    ['SOS', {}, '/home'],
    ['CHAT_MESSAGE', { chatId: 'all' }, { pathname: '/chat/[id]', params: { id: 'all' } }],
    ['CHAT_MESSAGE', {}, '/chats'],
  ] as const)('%s %j', (type, extra, where) => {
    openTarget({ type, circleId: 'c1', ...extra }, mine);
    expect(went()).toEqual(where);
  });

  it('switches to the patient the notification is about first', () => {
    openTarget({ type: 'NOTE_URGENT', circleId: 'c2' }, mine);
    expect(useSessionStore.getState().activeCircleId).toBe('c2');
    expect(went()).toBe('/notes');
  });

  it('stays on the bell list for a family I am no longer in, without switching', () => {
    openTarget({ type: 'NOTE_URGENT', circleId: 'gone' }, mine);
    expect(useSessionStore.getState().activeCircleId).toBe('c1');
    expect(went()).toBe('/notifications');
  });

  it('stays on the bell list when the notification has no patient', () => {
    openTarget({ type: 'NOTE_URGENT' }, mine);
    expect(went()).toBe('/notifications');
  });

  it('goes to the bell list for a kind this app version does not know', () => {
    openTarget({ type: 'SOMETHING_NEW' as never, circleId: 'c1' }, mine);
    expect(went()).toBe('/notifications');
  });
});
