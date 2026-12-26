import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getChatFileLink, listChats, listMessages, markChatRead, sendMessage, startUpload, type ChatMessage } from '@/api/chat.api';
import { ApiError } from '@/api/errors';
import ChatScreen from '@/app/chat/[id]';
import ChatsScreen from '@/app/chats';
import { LightColors } from '@/constants/theme';
import { toBubbles } from '@/features/chat/bubbles';
import { closeChat, isOpenChat, openChat, useOpenChat } from '@/features/chat/open-chat';
import { fileSize, fileType, type LocalChatFile } from '@/features/chat/files';
import { saveEntry, sendWaiting } from '@/features/outbox/outbox';
import { useOutbox, type OutboxEntry } from '@/features/outbox/store';
import '@/i18n';
import { queryClient } from '@/lib/query-client';
import { useSessionStore } from '@/store/session-store';

jest.mock('@react-native-community/netinfo', () => jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock'));
let mockFocused = true;
let mockChatWith = 'all';
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true, replace: jest.fn() },
  useLocalSearchParams: () => ({ id: mockChatWith }),
  useIsFocused: () => mockFocused,
}));
jest.mock('@/api/chat.api', () => ({
  ...jest.requireActual('@/api/chat.api'),
  listChats: jest.fn(),
  listMessages: jest.fn(),
  markChatRead: jest.fn(),
  sendMessage: jest.fn(),
  startUpload: jest.fn(),
  getChatFileLink: jest.fn(),
}));
const mockUpload = jest.fn();
const mockPicture = jest.fn(async () => 'PICTURE');
jest.mock('expo-file-system', () => ({
  ...jest.requireActual('expo-file-system'),
  File: class {
    exists = true;
    upload = mockUpload;
    base64 = () => mockPicture();
  },
  UploadType: { BINARY_CONTENT: 0 },
}));
const mockOpen = jest.fn(async (_url: string) => ({}));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: (url: string) => mockOpen(url) }));
jest.mock('@/features/circles/use-circles', () => ({
  useActiveCircle: () => ({ circle: { id: 'c1', careRecipient: { fullName: 'Ramesh' } }, can: { manageMembers: true } }),
}));

const send = jest.mocked(sendMessage);
const read = jest.mocked(markChatRead);
const message = (id: string, sender: string, at: string, text = id): ChatMessage => ({ id, text, sender: { id: sender, name: sender }, createdAt: at });
const today = (time: string) => `2026-12-26T${time}:00`;
const screen = (page: React.ReactNode) => (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
    <QueryClientProvider client={queryClient}>{page}</QueryClientProvider>
  </SafeAreaProvider>
);
const summary = { name: null, profilePhoto: null, role: null, active: true, lastMessage: null, unread: 0 };

beforeEach(() => {
  jest.clearAllMocks();
  queryClient.clear();
  mockFocused = true;
  mockChatWith = 'all';
  AppState.currentState = 'active';
  useOutbox.setState({ entries: [] });
  useSessionStore.setState({ status: 'signedIn', user: { id: 'asha', name: 'Asha' } as never });
  onlineManager.setOnline(true);
  read.mockResolvedValue({ read: true });
  jest.mocked(listChats).mockResolvedValue({
    unreadCount: 2,
    chats: [
      { ...summary, with: 'all', unread: 2, lastMessage: message('m2', 'ravi', today('10:05'), 'Papa ate well') },
      { ...summary, with: 'rao', name: 'Dr Rao', role: 'PAID_DOCTOR' },
    ],
  });
  jest.mocked(listMessages).mockResolvedValue({ hasMore: false, messages: [message('m2', 'ravi', today('10:05'), 'Papa ate well'), message('m1', 'asha', today('10:00'), 'Did he eat?')] });
});
afterEach(() => queryClient.clear());

const entry = (id: string, text: string, state: OutboxEntry['state'], chatWith = 'all') =>
  ({ id, userId: 'asha', circleId: 'c1', at: today('11:00'), kind: 'chat', body: { chatWith, text }, state }) as OutboxEntry;

describe('what a chat shows', () => {
  const saved = [message('4', 'ravi', today('10:10')), message('3', 'ravi', today('10:05')), message('2', 'asha', today('09:00')), message('1', 'ravi', '2026-12-25T21:00:00')];

  it('messages still on this phone come last, in the order they were written', () => {
    const list = toBubbles(saved, [entry('a', 'one', 'sending'), entry('b', 'two', 'waiting'), entry('x', 'private', 'waiting', 'rao')], 'all', 'asha', true);
    expect(list.map((m) => m.id)).toEqual(['b', 'a', '4', '3', '2', '1']);
    expect(list[0]).toMatchObject({ mine: true, state: 'waiting', text: 'two' });
  });

  it('a message that just arrived on the server shows once', () => {
    expect(toBubbles([message('a', 'asha', today('11:00')), ...saved], [entry('a', 'one', 'sent')], 'all', 'asha').filter((m) => m.id === 'a')).toHaveLength(1);
  });

  it('the name is above the first message of a person, and the day above the first of a day', () => {
    const list = toBubbles(saved, [], 'all', 'asha', true);
    expect(list.map((m) => m.name)).toEqual([null, 'ravi', null, 'ravi']);
    expect(list.map((m) => m.firstOfDay)).toEqual([false, false, true, true]);
    expect(toBubbles(saved, [], 'ravi', 'asha').every((m) => m.name === null)).toBe(true);
  });
});

describe('chat screen', () => {
  it('shows the messages, marks them as read, and sends', async () => {
    send.mockResolvedValue({} as never);
    const { findByText, getByLabelText, getByText } = await render(screen(<ChatScreen />));
    await findByText('Papa ate well');
    getByText('Everyone in the group can read this chat.');
    await waitFor(() => expect(read).toHaveBeenCalledWith('c1', 'all', 'm2'));
    expect(read).toHaveBeenCalledTimes(1);

    getByLabelText('Record a voice message'); // nothing written yet: the button is the microphone
    await fireEvent.changeText(getByLabelText('Write a message'), '  Thank you  ');
    await fireEvent.press(getByLabelText('Send'));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send).toHaveBeenCalledWith('c1', 'all', { id: expect.stringMatching(/^[0-9a-f]{24}$/), text: 'Thank you' });
    expect(getByLabelText('Write a message').props.value).toBe('');
  });

  it('without internet the message stays in the chat and is sent later with the same id', async () => {
    onlineManager.setOnline(false);
    queryClient.setQueryData(['chat', 'c1', 'with', 'all'], { pages: [{ messages: [], hasMore: false }], pageParams: [undefined] });
    const { getByLabelText, findByLabelText } = await render(screen(<ChatScreen />));
    await fireEvent.changeText(getByLabelText('Write a message'), 'Call me');
    await fireEvent.press(getByLabelText('Send'));
    await findByLabelText(/You, Call me, .*Not sent yet/);
    expect(send).not.toHaveBeenCalled();
    const { id } = useOutbox.getState().entries[0];
    onlineManager.setOnline(true);
    send.mockResolvedValue({} as never);
    await act(async () => void (await sendWaiting()));
    expect(send).toHaveBeenCalledWith('c1', 'all', { id, text: 'Call me' });
  });

  it('ticks: one when sent, two when it reached them, two in orange-yellow when seen', async () => {
    const mine = (id: string, status: ChatMessage['status']) => ({ ...message(id, 'asha', today('10:00')), status });
    jest.mocked(listMessages).mockResolvedValue({ hasMore: false, messages: [mine('c', 'SENT'), mine('b', 'DELIVERED'), mine('a', 'SEEN')] });
    const { findByLabelText } = await render(screen(<ChatScreen />));
    const look = async (label: RegExp) => JSON.stringify((await findByLabelText(label)).toJSON());
    const [one, two, seen] = [await look(/^You, c, .*, Sent$/), await look(/^You, b, .*, Reached their phone$/), await look(/^You, a, .*, Seen$/)];
    expect(one).toContain('"checkmark"');
    expect(two).toContain('"checklist.checked"');
    expect(two).not.toContain(LightColors.warning);
    expect(seen).toContain('"checklist.checked"');
    expect(seen).toContain(LightColors.warning);
  });

  it('a refused message is kept and says so', async () => {
    send.mockRejectedValue(new ApiError(404, 'MEMBER_NOT_FOUND', 'x'));
    const { findByText, getByLabelText } = await render(screen(<ChatScreen />));
    await findByText('Papa ate well');
    await fireEvent.changeText(getByLabelText('Write a message'), 'Hello');
    await fireEvent.press(getByLabelText('Send'));
    await findByText('Not sent. Tap to see why.');
    expect(useOutbox.getState().entries[0]).toMatchObject({ state: 'failed', body: { text: 'Hello' } });
  });

  it('nothing counts as read while another page is on top', async () => {
    mockFocused = false;
    const { findByText } = await render(screen(<ChatScreen />));
    await findByText('Papa ate well');
    expect(read).not.toHaveBeenCalled();
    expect(useOpenChat.getState().circleId).toBeNull();
  });
});

describe('files', () => {
  const video: LocalChatFile = { kind: 'VIDEO', fileName: 'x.mp4', name: 'walk.mp4', size: 9_000_000, durationSeconds: 12 };
  beforeEach(() => {
    jest.mocked(startUpload).mockResolvedValue({ uploadUrl: 'https://storage/x', headers: { 'Content-Type': 'video/mp4' } });
    mockUpload.mockResolvedValue({ status: 200, body: '', headers: {} });
    send.mockResolvedValue({} as never);
  });

  it('goes straight to the storage, and only then becomes a message', async () => {
    const { id, queued } = await saveEntry('c1', 'chat', { chatWith: 'rao', text: '', file: video });
    expect(queued).toBe(false);
    expect(startUpload).toHaveBeenCalledWith('c1', 'rao', { id, kind: 'VIDEO', name: 'walk.mp4', size: 9_000_000, durationSeconds: 12 });
    expect(mockUpload).toHaveBeenCalledWith('https://storage/x', expect.objectContaining({ httpMethod: 'PUT', headers: { 'Content-Type': 'video/mp4' } }));
    expect(send).toHaveBeenCalledWith('c1', 'rao', { id, file: true });
  });

  it('a video takes its picture along', async () => {
    await saveEntry('c1', 'chat', { chatWith: 'rao', text: '', file: { ...video, previewName: 'x.jpg' } });
    expect(startUpload).toHaveBeenCalledWith('c1', 'rao', expect.objectContaining({ kind: 'VIDEO', preview: 'PICTURE' }));
    // A picture that is too big, or gone, must not stop the video.
    for (const picture of [Promise.resolve('x'.repeat(200_001)), Promise.reject(new Error('gone'))]) {
      mockPicture.mockReturnValueOnce(picture);
      const { queued } = await saveEntry('c1', 'chat', { chatWith: 'rao', text: '', file: { ...video, previewName: 'x.jpg' } });
      expect(queued).toBe(false);
      expect(jest.mocked(startUpload).mock.lastCall?.[2].preview).toBeUndefined();
    }
  });

  it('the picture of a video is loaded by itself, the video is not', async () => {
    jest.mocked(listMessages).mockResolvedValue({
      hasMore: false,
      messages: [{ ...message('p', 'ravi', today('10:00'), ''), file: { kind: 'VIDEO', name: 'walk.mp4', size: 9_000_000, durationSeconds: 12, hasPreview: true } }],
    });
    jest.mocked(getChatFileLink).mockClear();
    jest.mocked(getChatFileLink).mockResolvedValue({ url: 'https://link/p', expiresAt: '' });
    const { findByLabelText } = await render(screen(<ChatScreen />));
    await findByLabelText('Video, 0:12 • 8.6 MB, Open');
    await waitFor(() => expect(getChatFileLink).toHaveBeenCalledWith('c1', expect.anything(), 'p', true));
    expect(getChatFileLink).toHaveBeenCalledTimes(1);
  });

  it('is not uploaded again when the server already has it', async () => {
    jest.mocked(startUpload).mockResolvedValue({ uploadUrl: null, headers: {} });
    await saveEntry('c1', 'chat', { chatWith: 'rao', text: '', file: video });
    expect(mockUpload).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('a slow video does not hold up a text message', async () => {
    let arrive = (_: unknown) => {};
    mockUpload.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    const file = saveEntry('c1', 'chat', { chatWith: 'rao', text: '', file: video });
    await saveEntry('c1', 'chat', { chatWith: 'rao', text: 'Quick' });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('c1', 'rao', expect.objectContaining({ text: 'Quick' }));
    arrive({ status: 200 });
    await file;
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('stays on the phone when the upload breaks off; a refused one says so', async () => {
    mockUpload.mockRejectedValueOnce(new Error('connection lost'));
    expect((await saveEntry('c1', 'chat', { chatWith: 'rao', text: '', file: video })).queued).toBe(true);
    await sendWaiting();
    expect(send).toHaveBeenCalledTimes(1);
    mockUpload.mockResolvedValue({ status: 403 });
    await expect(saveEntry('c1', 'chat', { chatWith: 'rao', text: '', file: video })).rejects.toMatchObject({ code: 'UPLOAD_REFUSED' });
    expect(useOutbox.getState().entries.at(-1)).toMatchObject({ state: 'failed' });
  });

  it('a document opens with a tap, and nothing is loaded before that', async () => {
    jest.mocked(listMessages).mockResolvedValue({
      hasMore: false,
      messages: [{ ...message('d', 'ravi', today('10:00'), ''), file: { kind: 'DOCUMENT', name: 'Blood report.pdf', size: 1_258_291 } }],
    });
    jest.mocked(getChatFileLink).mockResolvedValue({ url: 'https://link/d', expiresAt: '' });
    const { findByLabelText } = await render(screen(<ChatScreen />));
    const row = await findByLabelText('Blood report.pdf, 1.2 MB, Open');
    expect(getChatFileLink).not.toHaveBeenCalled();
    await fireEvent.press(row);
    await waitFor(() => expect(mockOpen).toHaveBeenCalledWith('https://link/d'));
  });

  it('a video plays inside the app; if it cannot be loaded, trying again asks for a new link', async () => {
    jest.mocked(listMessages).mockResolvedValue({
      hasMore: false,
      messages: [{ ...message('v', 'ravi', today('10:00'), ''), file: { kind: 'VIDEO', name: 'walk.mp4', size: 9_000_000, durationSeconds: 12 } }],
    });
    jest.mocked(getChatFileLink).mockRejectedValueOnce(new ApiError(404, 'FILE_NOT_FOUND', 'x')).mockResolvedValue({ url: 'https://link/v', expiresAt: '' });
    const { findByLabelText, findByText, queryByText } = await render(screen(<ChatScreen />));
    const row = await findByLabelText('Video, 0:12 • 8.6 MB, Open');
    expect(getChatFileLink).not.toHaveBeenCalled();
    mockOpen.mockClear();
    await fireEvent.press(row);
    await fireEvent.press(await findByText('Try again'));
    await findByLabelText('Video');
    expect(mockOpen).not.toHaveBeenCalled();
    await fireEvent.press(await findByLabelText('Close video'));
    await waitFor(() => expect(queryByText('Close video')).toBeNull());
  });

  it('knows what may be sent, also when the phone gives no type', () => {
    expect(fileType('Report.PDF')?.kind).toBe('DOCUMENT');
    expect(fileType('clip', 'video/3gpp')).toEqual({ kind: 'VIDEO', extension: '.3gp' });
    expect(fileType('photo.jpeg', 'application/octet-stream')?.kind).toBe('PHOTO');
    expect(fileType('app.apk', 'application/vnd.android.package-archive')).toBeNull();
    expect([fileSize(300), fileSize(2_200_000), fileSize(40_000_000)]).toEqual(['1 KB', '2.1 MB', '38 MB']);
  });
});

it('the list has everyone and each person, with what is new', async () => {
  const { findByLabelText, getByText } = await render(screen(<ChatsScreen />));
  await findByLabelText("Everyone, Ramesh's family, helpers and doctors, New messages: 2, ravi: Papa ate well");
  await findByLabelText('Dr Rao, Doctor, Tap to write the first message');
  getByText(/Use SOS or call 112/);
});

it('the phone is quiet only for the chat on the screen', () => {
  const push = { type: 'CHAT_MESSAGE', circleId: 'c1', chatId: 'rao' };
  expect(isOpenChat(push)).toBe(false);
  openChat('c1', 'rao');
  expect(isOpenChat(push)).toBe(true);
  expect(isOpenChat({ ...push, chatId: 'all' })).toBe(false);
  expect(isOpenChat({ ...push, circleId: 'c2' })).toBe(false);
  expect(isOpenChat({ type: 'SOS', circleId: 'c1' })).toBe(false);
  closeChat();
  expect(isOpenChat(push)).toBe(false);
});
