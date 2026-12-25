import { fireEvent, render } from '@testing-library/react-native';
import { useState } from 'react';

import type { AppNotification, NotificationType } from '@/api/notifications.api';
import { NotificationFilters } from '@/components/notifications/NotificationFilters';
import { filterNotifications, type NotificationFilter } from '@/features/notifications/filters';
import '@/i18n';

const make = (id: string, type: NotificationType, careCircle: string, readAt: string | null = null): AppNotification => ({
  id, type, careCircle, readAt, data: {}, createdAt: '2026-12-25T10:00:00Z',
});
const list = [
  make('1', 'DOSE_MISSED', 'mum'),
  make('2', 'STOCK_LOW', 'dad', '2026-12-25T11:00:00Z'),
  make('3', 'SOS', 'dad'),
  make('4', 'VISIT_REPLY', 'mum', '2026-12-25T11:00:00Z'),
];
const ids = (f: NotificationFilter) => filterNotifications(list, f).map((n) => n.id).join('');

it('filters by unread, type and patient, also together', () => {
  expect(ids({})).toBe('1234');
  expect(ids({ unread: true })).toBe('13');
  expect(ids({ group: 'medicines' })).toBe('12');
  expect(ids({ circleId: 'dad' })).toBe('23');
  expect(ids({ unread: true, group: 'medicines', circleId: 'dad' })).toBe('');
});

const patients = [{ id: 'mum', name: 'Mum' }, { id: 'dad', name: 'Dad' }];
const changed = jest.fn();
function Harness({ people = patients }: { people?: typeof patients }) {
  const [filter, setFilter] = useState<NotificationFilter>({});
  return <NotificationFilters list={list} patients={people} filter={filter} onChange={(f) => { changed(f); setFilter(f); }} />;
}

it('choosing a type keeps Unread on, and All clears everything', async () => {
  const { getByLabelText } = await render(<Harness />);
  await fireEvent.press(getByLabelText('Unread (2)'));
  await fireEvent.press(getByLabelText('Type ▾'));
  await fireEvent.press(getByLabelText('Medicines (1)'));
  expect(changed).toHaveBeenLastCalledWith({ unread: true, group: 'medicines' });
  await fireEvent.press(getByLabelText('All'));
  expect(changed).toHaveBeenLastCalledWith({});
});

it('the patient filter shows only with more than one patient', async () => {
  const { queryByLabelText } = await render(<Harness people={patients.slice(0, 1)} />);
  expect(queryByLabelText('Patient ▾')).toBeNull();
});
