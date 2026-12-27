import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { GestureHandlerRootView, State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  changeMessage,
  deleteMessage,
  getChatFileLink,
  getMessageInfo,
  listChats,
  listChatFiles,
  listMessages,
  listStarred,
  markChatRead,
  sendMessage,
  startUpload,
  type ChatMessage,
} from '@/api/chat.api';
import { getCircle } from '@/api/circles.api';
import { ApiError } from '@/api/errors';
import { listTasks } from '@/api/tasks.api';
import ChatScreen from '@/app/chat/[id]';
import ChatsScreen from '@/app/chats';
import ContactScreen from '@/app/contact/[id]';
import StarredScreen from '@/app/starred';
import { LightColors } from '@/constants/theme';
import { toBubbles } from '@/features/chat/bubbles';
import { router } from 'expo-router';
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
let mockMessage: string | undefined;
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true, replace: jest.fn(), dismissTo: jest.fn() },
  useLocalSearchParams: () => ({ id: mockChatWith, message: mockMessage }),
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
  changeMessage: jest.fn(),
  deleteMessage: jest.fn(),
  getMessageInfo: jest.fn(),
  listStarred: jest.fn(),
  listChatFiles: jest.fn(),
}));
jest.mock('@/api/circles.api', () => ({ ...jest.requireActual('@/api/circles.api'), getCircle: jest.fn() }));
jest.mock('@/api/tasks.api', () => ({ ...jest.requireActual('@/api/tasks.api'), listTasks: jest.fn() }));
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
  circleKeys: { detail: (id: string) => ['circles', id] },
  useActiveCircle: () => ({ circle: { id: 'c1', careRecipient: { fullName: 'Ramesh' } }, can: { manageMembers: true } }),
}));

const send = jest.mocked(sendMessage);
const read = jest.mocked(markChatRead);
const message = (id: string, sender: string, at: string, text = id): ChatMessage => ({ id, text, sender: { id: sender, name: sender }, createdAt: at });
const today = (time: string) => `2026-12-26T${time}:00`;
const screen = (page: React.ReactNode) => (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
    <GestureHandlerRootView>
      <QueryClientProvider client={queryClient}>{page}</QueryClientProvider>
    </GestureHandlerRootView>
  </SafeAreaProvider>
);
const summary = { name: null, profilePhoto: null, role: null, active: true, lastMessage: null, unread: 0 };

beforeEach(() => {
  jest.clearAllMocks();
  queryClient.clear();
  mockFocused = true;
  mockChatWith = 'all';
  mockMessage = undefined;
  AppState.currentState = 'active';
  useOutbox.setState({ entries: [] });
  useSessionStore.setState({ status: 'signedIn', user: { id: 'asha', name: 'Asha' } as never });
  onlineManager.setOnline(true);
  read.mockResolvedValue({ read: true });
  jest.mocked(listTasks).mockResolvedValue([]);
  jest.mocked(listChatFiles).mockResolvedValue({ hasMore: false, messages: [] });
  jest.mocked(getCircle).mockResolvedValue({
    members: [
      { id: '1', role: 'MAIN_CARETAKER', user: { id: 'asha', name: 'Asha' } },
      { id: '2', role: 'PAID_DOCTOR', joinedAt: '2026-12-01T10:00:00', user: { id: 'rao', name: 'Dr Rao', phone: '9876543210', profilePhoto: 'https://photos/rao.jpg' } },
      { id: '3', role: 'PAID_CARETAKER', user: { id: 'meena', name: 'Meena' } },
    ],
  } as never);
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
    getByLabelText('ravi, Papa ate well, 10:05 AM');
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

describe('holding a message', () => {
  const change = jest.mocked(changeMessage);
  const remove = jest.mocked(deleteMessage);
  /** The server does what it is told, so the page loaded again after a change is right too. */
  let server: ChatMessage[];
  let pins: string[];
  beforeEach(() => {
    server = [message('m2', 'ravi', today('10:05'), 'Papa ate well'), { ...message('m1', 'asha', today('10:00'), 'Did he eat?'), status: 'SEEN' }];
    pins = [];
    jest.mocked(listMessages).mockImplementation(async () => ({ hasMore: false, messages: server, pinned: server.filter((m) => pins.includes(m.id)) }));
    change.mockImplementation(async (_c, _w, id, body) => {
      const { reaction, ...marks } = body as { reaction?: string | null };
      const reactions = reaction ? [{ emoji: reaction, id: 'asha', name: 'Asha' }] : [];
      server = server.map((m) => (m.id === id ? { ...m, ...marks, ...(reaction === undefined ? {} : { reactions }) } : m));
      if ('pinned' in body) pins = body.pinned ? [id] : [];
    });
    remove.mockImplementation(async (_c, _w, id, who) => {
      server = who === 'me' ? server.filter((m) => m.id !== id) : server.map((m) => (m.id === id ? { ...m, text: '', deleted: true } : m));
    });
    send.mockResolvedValue({} as never);
  });
  const open = async (label: RegExp) => {
    const view = await render(screen(<ChatScreen />));
    await fireEvent(await view.findByLabelText(label), 'longPress');
    await view.findByText('Forward');
    return view;
  };

  it('a private chat has no text about who reads it', async () => {
    mockChatWith = 'rao';
    const { findByText, queryByText } = await render(screen(<ChatScreen />));
    await findByText('Dr Rao');
    expect(queryByText(/Private|can read/)).toBeNull();
  });

  it('reply: the message is above the text box, goes along once, and is shown in the answer', async () => {
    const view = await open(/^ravi, Papa ate well/);
    await fireEvent.press(view.getByText('Reply'));
    await view.findByLabelText('Do not answer this message');
    await fireEvent.changeText(view.getByLabelText('Write a message'), 'Great');
    onlineManager.setOnline(false);
    await fireEvent.press(view.getByLabelText('Send'));
    await view.findByLabelText('ravi: Papa ate well'); // waiting without internet, with what it answers
    expect(view.queryByLabelText('Do not answer this message')).toBeNull();
    onlineManager.setOnline(true);
    await act(async () => void (await sendWaiting()));
    expect(send).toHaveBeenCalledWith('c1', 'all', { id: expect.any(String), text: 'Great', replyTo: 'm2' });
    await fireEvent.changeText(view.getByLabelText('Write a message'), 'Next');
    await fireEvent.press(view.getByLabelText('Send'));
    await waitFor(() => expect(send).toHaveBeenLastCalledWith('c1', 'all', { id: expect.any(String), text: 'Next' }));
  });

  it('swiping a message to the right answers it; a short pull does nothing', async () => {
    const view = await render(screen(<ChatScreen />));
    await view.findByLabelText(/^ravi, Papa ate well/);
    const swipe = (far: number) =>
      act(async () =>
        fireGestureHandler(getByGestureTestId('swipe-m2') as never, [
          { state: State.BEGAN, translationX: 0 },
          { state: State.ACTIVE, translationX: 20 },
          { translationX: far },
          { state: State.END, translationX: far },
        ] as never),
      );
    await swipe(30);
    expect(view.queryByLabelText('Do not answer this message')).toBeNull();
    await swipe(70);
    await view.findByLabelText('Do not answer this message');
  });

  it('react, see who reacted, and take it away', async () => {
    server[0].reactions = [{ emoji: '👍', id: 'rao', name: 'Dr Rao' }];
    change.mockImplementation(async (_c, _w, id, body) => {
      const { reaction } = body as { reaction: string | null };
      server = server.map((m) => (m.id === id ? { ...m, reactions: [{ emoji: '👍', id: 'rao', name: 'Dr Rao' }, ...(reaction ? [{ emoji: reaction, id: 'asha', name: 'Asha' }] : [])] } : m));
    });
    const view = await open(/^ravi, Papa ate well/);
    await fireEvent.press(view.getByLabelText('React with 👍'));
    expect(change).toHaveBeenCalledWith('c1', 'all', 'm2', { reaction: '👍' });
    await fireEvent.press(await view.findByLabelText('Reactions: Dr Rao 👍, Asha 👍'));
    expect(view.getByText('👍 2')).toBeTruthy();
    await view.findByText('Dr Rao');
    await fireEvent.press(view.getByLabelText('You, 👍, Tap to remove'));
    expect(change).toHaveBeenLastCalledWith('c1', 'all', 'm2', { reaction: null });
    await view.findByLabelText('Reactions: Dr Rao 👍');
  });

  it('forward to several chats', async () => {
    const view = await open(/^ravi, Papa ate well/);
    await fireEvent.press(view.getByText('Forward'));
    await fireEvent.press(await view.findByRole('checkbox', { name: 'Dr Rao' }));
    await fireEvent.press(view.getByRole('checkbox', { name: 'Everyone' }));
    await fireEvent.press(view.getByText('Send (2)'));
    await view.findByText('Forwarded ✓');
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    for (const to of ['rao', 'all']) expect(send).toHaveBeenCalledWith('c1', to, { id: expect.any(String), forward: { from: 'all', messageId: 'm2' } });
  });

  it('star and pin show at once; the pin is on top of the chat', async () => {
    const view = await open(/^ravi, Papa ate well/);
    await fireEvent.press(view.getByText('Star'));
    await view.findByLabelText(/^ravi, Papa ate well.*Starred$/);
    expect(change).toHaveBeenCalledWith('c1', 'all', 'm2', { starred: true });
    await fireEvent(view.getByLabelText(/^ravi, Papa ate well/), 'longPress');
    await view.findByText('Remove star');
    await fireEvent.press(view.getByText('Pin for everyone'));
    await view.findByLabelText('Pinned message: Papa ate well');
    expect(change).toHaveBeenLastCalledWith('c1', 'all', 'm2', { pinned: true });
  });

  it('delete for everyone only for my own message; the others keep a note that it was deleted', async () => {
    const view = await open(/^You, Did he eat/);
    await fireEvent.press(view.getByText('Delete'));
    expect(remove).not.toHaveBeenCalled();
    await fireEvent.press(await view.findByText('Delete for everyone'));
    await view.findByLabelText(/^You, This message was deleted/);
    expect(remove).toHaveBeenCalledWith('c1', 'all', 'm1', 'everyone');
    await fireEvent(view.getByLabelText(/^ravi, Papa ate well/), 'longPress');
    await fireEvent.press(await view.findByText('Delete'));
    await view.findByText('Delete for me');
    expect(view.queryByText('Delete for everyone')).toBeNull();
    await fireEvent.press(view.getByText('Delete for me'));
    await waitFor(() => expect(view.queryByLabelText(/^ravi, Papa ate well/)).toBeNull());
  });

  it('when it cannot be deleted it comes back, and says why', async () => {
    remove.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'x'));
    const view = await open(/^You, Did he eat/);
    await fireEvent.press(view.getByText('Delete'));
    await fireEvent.press(await view.findByText('Delete for everyone'));
    await view.findByText(/Could not reach CareOS/);
    await view.findByLabelText(/^You, Did he eat/);
  });

  it('info: when it was sent, seen and by whom', async () => {
    jest.mocked(getMessageInfo).mockResolvedValue({
      sentAt: today('10:00'),
      people: [
        { id: 'rao', name: 'Dr Rao', profilePhoto: null, status: 'SENT', deliveredAt: null, seenAt: null },
        { id: 'ravi', name: 'Ravi', profilePhoto: null, status: 'SEEN', deliveredAt: today('10:01'), seenAt: today('10:04') },
      ],
    });
    const view = await open(/^You, Did he eat/);
    await fireEvent.press(view.getByText('Info'));
    await view.findByLabelText(/^Sent: .*10:00 AM$/);
    view.getByLabelText(/^Seen: .*10:04 AM$/);
    view.getByLabelText(/^Reached their phone: .*10:01 AM$/);
    view.getByLabelText('Has not reached their phone yet');
  });

  it('a message still on this phone has no menu; a deleted one can only be removed for me', async () => {
    useOutbox.setState({ entries: [entry('w', 'Waiting', 'waiting')] });
    server = [{ ...message('m1', 'asha', today('10:00'), ''), deleted: true }];
    const view = await render(screen(<ChatScreen />));
    await fireEvent(await view.findByLabelText(/^You, Waiting/), 'longPress');
    expect(view.queryByText('Delete')).toBeNull();
    await fireEvent(await view.findByLabelText(/^You, This message was deleted/), 'longPress');
    await fireEvent.press(await view.findByText('Delete'));
    await view.findByText('Delete for me');
    expect(view.queryByText('Reply') ?? view.queryByText('Delete for everyone')).toBeNull();
  });

  it('going to an old message loads the pages before it', async () => {
    mockMessage = 'old';
    jest.mocked(listMessages).mockImplementation(async (_c, _w, before) =>
      before ? { hasMore: false, messages: [message('old', 'ravi', today('08:00'), 'Long ago')] } : { hasMore: true, messages: server },
    );
    const view = await render(screen(<ChatScreen />));
    await view.findByLabelText(/^ravi, Long ago/);
    expect(listMessages).toHaveBeenCalledWith('c1', 'all', 'm1');
  });

  it('my starred messages of all chats, and taking a star away', async () => {
    jest.mocked(listStarred).mockResolvedValueOnce({ messages: [{ ...message('s', 'rao', today('09:00'), 'Take it after food'), with: 'rao' }] }).mockResolvedValue({ messages: [] });
    const view = await render(screen(<StarredScreen />));
    const row = await view.findByLabelText(/Take it after food$/);
    expect(within(row).getByText('Take it after food')).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Remove star'));
    expect(change).toHaveBeenCalledWith('c1', 'rao', 's', { starred: false });
    await view.findByText('No starred messages');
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

describe('who is this', () => {
  it('a tap on the name in a chat opens the details', async () => {
    mockChatWith = 'rao';
    const view = await render(screen(<ChatScreen />));
    await fireEvent.press(await view.findByLabelText('Dr Rao, see details'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/contact/[id]', params: { id: 'rao' } });
  });

  it('a tap on a picture in the list shows it bigger, the next tap on the whole screen', async () => {
    jest.mocked(listChats).mockResolvedValue({
      unreadCount: 0,
      chats: [{ ...summary, with: 'all' }, { ...summary, with: 'rao', name: 'Dr Rao', role: 'PAID_DOCTOR', profilePhoto: 'https://photos/rao.jpg' }],
    });
    const view = await render(screen(<ChatsScreen />));
    await fireEvent.press(await view.findByLabelText('Photo of Dr Rao'));
    expect(router.push).not.toHaveBeenCalled();
    await view.findByLabelText('Call');
    await fireEvent.press(view.getByLabelText('Photo of Dr Rao, Open photo'));
    await fireEvent.press(await view.findByLabelText('Close photo'));
    await fireEvent.press(view.getByLabelText('Details'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/contact/[id]', params: { id: 'rao' } });
  });

  it('without a photo there is nothing to open, and nobody can call without a number', async () => {
    const view = await render(screen(<ChatsScreen />));
    await fireEvent.press(await view.findByLabelText('Photo of Everyone'));
    await view.findByLabelText('Details');
    expect(view.queryByLabelText(/Open photo/)).toBeNull();
    expect(view.queryByLabelText('Call')).toBeNull();
  });

  it('the page of a doctor: role, number, shared files, visits, and changing the role for the main caretaker', async () => {
    mockChatWith = 'rao';
    jest.mocked(listChatFiles).mockResolvedValue({
      hasMore: false,
      messages: [{ ...message('d', 'rao', today('10:00'), ''), file: { kind: 'DOCUMENT', name: 'Blood report.pdf', size: 1_258_291 } }],
    });
    const view = await render(screen(<ContactScreen />));
    await view.findByLabelText('Phone number: 9876543210');
    view.getByText('Doctor');
    view.getByLabelText('In the group since: 1 Dec 2026');
    await view.findByLabelText('Blood report.pdf, 1.2 MB, Open');
    view.getByLabelText('Doctor visits');
    await fireEvent.press(view.getByLabelText('Change role or remove'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/circle/members', params: { manage: 'rao' } });
    await fireEvent.press(view.getByLabelText('Message'));
    expect(router.dismissTo).toHaveBeenCalledWith({ pathname: '/chat/[id]', params: { id: 'rao' } });
  });

  it('a helper: their work today', async () => {
    mockChatWith = 'meena';
    jest.mocked(listTasks).mockResolvedValue([{ id: 't', title: 'Give lunch', status: 'COMPLETED' }] as never);
    const view = await render(screen(<ContactScreen />));
    await view.findByLabelText('Give lunch, Done');
    expect(listTasks).toHaveBeenCalledWith('c1', expect.objectContaining({ assignedTo: 'meena', tab: 'today' }));
    view.getByLabelText('Phone number: Not added');
    expect(view.queryByLabelText('Call')).toBeNull();
    expect(view.queryByLabelText('Doctor visits')).toBeNull();
  });

  it('the group: everybody in it; a tap opens that person', async () => {
    const view = await render(screen(<ContactScreen />));
    await view.findByText('People in the group (3)');
    await view.findByText('Nothing shared in this chat yet.');
    await fireEvent.press(view.getByLabelText('Dr Rao, Doctor'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/contact/[id]', params: { id: 'rao' } });
    await fireEvent.press(view.getByLabelText('Asha (You), Main caretaker'));
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  it('somebody who left: only what is still known', async () => {
    mockChatWith = 'old';
    jest.mocked(listChats).mockResolvedValue({ unreadCount: 0, chats: [{ ...summary, with: 'old', name: 'Old helper', active: false }] });
    const view = await render(screen(<ContactScreen />));
    await view.findByText('Old helper');
    await view.findByText('This person is no longer in the group.');
    expect(view.queryByLabelText(/^Phone number/)).toBeNull();
    expect(view.queryByLabelText('Change role or remove')).toBeNull();
  });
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
