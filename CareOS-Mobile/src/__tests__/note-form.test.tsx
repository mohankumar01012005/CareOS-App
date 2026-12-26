import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import NoteScreen from '@/app/note/add';
import { getPermissions } from '@/constants/roles';
import '@/i18n';

const mockSave = jest.fn();
const mockCan = getPermissions('PAID_CARETAKER');
jest.mock('expo-router', () => ({ router: { back: jest.fn(), canGoBack: () => true }, useLocalSearchParams: () => ({}) }));
jest.mock('@/features/circles/use-circles', () => ({ useActiveCircle: () => ({ circle: { id: 'c1' }, can: mockCan }) }));
jest.mock('@/components/notes/AddFiles', () => ({ AddFiles: () => null }));
jest.mock('@/features/notes/use-note-files', () => ({ sendNoteFiles: jest.fn(), useDeleteNoteFiles: () => ({ isPending: false, error: null }) }));
jest.mock('@/features/notes/use-notes', () => ({
  useNote: () => ({ refetch: jest.fn() }),
  useCreateNote: () => ({ mutate: mockSave, isPending: false, error: null }),
  useUpdateNote: () => ({ mutate: jest.fn(), isPending: false, error: null }),
}));

const page = (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
    <NoteScreen />
  </SafeAreaProvider>
);

it('says what is missing, then saves a note made only with taps', async () => {
  const { getByText, getByLabelText, queryByText } = await render(page);
  await fireEvent.press(getByText('Save note'));
  getByText(/^Tap a quick chip/);
  expect(mockSave).not.toHaveBeenCalled();

  expect(queryByText('The family gets an alert on their phones.')).toBeNull();
  await fireEvent.press(getByLabelText('Urgent'));
  getByText('The family gets an alert on their phones.');
  await fireEvent.press(getByLabelText('Incident'));
  await fireEvent.press(getByLabelText('Night'));
  await fireEvent.press(getByLabelText('Very good'));
  await fireEvent.press(getByLabelText('Happy'));
  await fireEvent.press(getByLabelText('Happy')); // a second tap takes it back
  await fireEvent.press(getByText('Save note'));

  expect(mockSave.mock.calls[0][0]).toMatchObject({
    category: 'INCIDENT',
    shift: 'night',
    urgency: 'URGENT',
    content: 'Food: Very good',
    dietMood: { appetite: 'excellent', mood: null, bowelMovement: null },
  });
});
