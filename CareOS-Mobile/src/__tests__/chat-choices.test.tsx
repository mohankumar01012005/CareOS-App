import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Composer } from '@/components/chat/Composer';
import { pickFile } from '@/features/chat/files';
import '@/i18n';

jest.mock('expo-router', () => ({ useIsFocused: () => true }));
jest.mock('@/features/chat/files', () => ({ ...jest.requireActual('@/features/chat/files'), pickFile: jest.fn(async () => null) }));

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const show = () =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Composer to="Asha" onCancelReply={jest.fn()} onSend={jest.fn()} onSendFile={jest.fn()} circleId="c1" onShare={jest.fn()} />
    </SafeAreaProvider>,
  );
const PLUS = 'Add photo, video or document';

test('+ opens the panel, and each picture opens the right thing and closes it', async () => {
  const screen = await show();
  for (const [word, spoken, from] of [
    ['Gallery', 'Photo or video from the phone', 'gallery'],
    ['Camera', 'Take photo', 'photo'],
    ['Video', 'Record video', 'video'],
    ['Document', 'Document (PDF, Word, Excel)', 'document'],
  ]) {
    await act(async () => fireEvent.press(screen.getByLabelText(PLUS)));
    expect(screen.getByText(word)).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByLabelText(spoken)));
    expect(pickFile).toHaveBeenLastCalledWith(from);
    expect(screen.queryByText(word)).toBeNull();
  }
});

test('× and typing close the panel', async () => {
  const screen = await show();
  await act(async () => fireEvent.press(screen.getByLabelText(PLUS)));
  await act(async () => fireEvent.press(screen.getByLabelText('Close')));
  expect(screen.queryByText('Gallery')).toBeNull();
  await act(async () => fireEvent.press(screen.getByLabelText(PLUS)));
  await act(async () => fireEvent(screen.getByLabelText('Write a message'), 'focus'));
  expect(screen.queryByText('Gallery')).toBeNull();
});

test('a camera that is not allowed: Back opens the panel again', async () => {
  jest.mocked(pickFile).mockResolvedValueOnce('camera');
  const screen = await show();
  await act(async () => fireEvent.press(screen.getByLabelText(PLUS)));
  await act(async () => fireEvent.press(screen.getByLabelText('Take photo')));
  await act(async () => fireEvent.press(screen.getByText('Back')));
  expect(screen.getByText('Gallery')).toBeTruthy();
});
