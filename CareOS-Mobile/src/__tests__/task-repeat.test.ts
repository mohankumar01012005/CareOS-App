import type { TFunction } from 'i18next';

import { deleteTaskQuestion } from '@/features/tasks/delete-question';
import { nextOfEachRepeat, repeatLabel } from '@/features/tasks/labels';

const t = ((key: string) => key.split('.').pop()) as unknown as TFunction;

test('says the days Monday first, and "every day" for all seven', () => {
  expect(repeatLabel(t, [0, 5, 1, 3])).toBe('1, 3, 5, 0');
  expect(repeatLabel(t, [0, 1, 2, 3, 4, 5, 6])).toBe('everyDay');
});

test('coming work shows only the next day of a repeating task', () => {
  const bath = { id: 'bath', days: [0, 1, 2, 3, 4, 5, 6], active: true };
  const ended = { id: 'walk', days: [1], active: false };
  const tasks = [{ id: 1, repeat: bath }, { id: 2 }, { id: 3, repeat: bath }, { id: 4, repeat: ended }, { id: 5, repeat: ended }];
  expect(nextOfEachRepeat(tasks).map((x) => x.id)).toEqual([1, 2, 4, 5]);
});

test('only a repeating task asks about the coming days', () => {
  const onDelete = jest.fn();
  const once = deleteTaskQuestion(t, { repeat: null }, onDelete);
  expect('more' in once).toBe(false);
  once.onConfirm();
  expect(onDelete).toHaveBeenLastCalledWith(false);

  const bath = deleteTaskQuestion(t, { repeat: { id: 'bath', days: [1], active: true } }, onDelete);
  if ('more' in bath) bath.more.onPress();
  expect(onDelete).toHaveBeenLastCalledWith(true);
});
