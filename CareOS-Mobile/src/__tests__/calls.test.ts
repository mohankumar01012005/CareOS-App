import type { Call, CallPerson } from '@/api/calls.api';
import * as api from '@/api/calls.api';
import { ApiError } from '@/api/errors';
import { answerCall, closeEndedCall, hangUp, startCall, toggleMic, useCall } from '@/features/calls/call';
import type { Tile } from '@/features/calls/engine';
import { callPhone } from '@/features/calls/phone';
import { callAgainWith, clock, columns, defaultOutput, historyKind, notHere, statusKey, whyEnded } from '@/features/calls/state';
import { useSessionStore } from '@/store/session-store';

jest.mock('@/api/calls.api');
jest.mock('@/features/calls/phone', () => ({
  callPhone: Object.fromEntries(
    ['ringCall', 'stopRinging', 'clearMissedCalls', 'showOngoingCall', 'endOngoingCall', 'keepAppAwake', 'playCallSound', 'setAtEar', 'setScreenOn', 'isPhoneLocked', 'addListener'].map((f) => [f, jest.fn()]),
  ),
}));
let mockMicrophone = true;
jest.mock('expo-audio', () => ({
  getRecordingPermissionsAsync: async () => ({ granted: mockMicrophone }),
  requestRecordingPermissionsAsync: async () => ({ granted: mockMicrophone }),
}));
jest.mock('expo-image-picker', () => ({ getCameraPermissionsAsync: async () => ({ granted: true }), requestCameraPermissionsAsync: async () => ({ granted: true }) }));

type Handlers = { onPeople(t: Tile[]): void; onReconnecting(on: boolean): void; onEnd(why: string): void };
const mockRooms: { handlers: Handlers; connect: jest.Mock; close: jest.Mock; setMicrophone: jest.Mock; setCamera: jest.Mock }[] = [];
jest.mock('@/features/calls/engine', () => ({
  openAudio: jest.fn(async () => undefined),
  closeAudio: jest.fn(async () => undefined),
  audioOutputs: jest.fn(async () => ['speaker', 'earpiece']),
  selectOutput: jest.fn(async () => undefined),
  CallRoomConnection: function (handlers: Handlers) {
    const room = { handlers, connect: jest.fn(async () => undefined), close: jest.fn(async () => undefined), setMicrophone: jest.fn(async () => undefined), setCamera: jest.fn(async () => undefined) };
    mockRooms.push(room);
    return room;
  },
}));

const person = (id: string, state: CallPerson['state'], more: Partial<CallPerson> = {}): CallPerson => ({ id, name: id, profilePhoto: null, state, ringing: false, ...more });
const call = (more: Partial<Call> = {}): Call => ({
  id: 'k1',
  circleId: 'c1',
  video: false,
  everyone: false,
  startedBy: { id: 'me', name: 'Asha' },
  people: [person('me', 'JOINED'), person('ravi', 'RINGING')],
  createdAt: '2026-12-31T10:00:00Z',
  answeredAt: null,
  endedAt: null,
  ringSeconds: 45,
  ...more,
});
const tile = (id: string): Tile => ({ id, name: id, isMe: id === 'me', speaking: false, micOn: true, weak: false, video: null });
const room = { url: 'wss://x', token: 't' };
const server = jest.mocked(api);
const target = { circleId: 'c1', chatWith: 'ravi', name: 'Ravi', patientName: 'Papa', video: false };
const now = () => useCall.getState().active!;
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);

describe('the rules', () => {
  it('says why a call is over', () => {
    const over = (state: CallPerson['state'], more: Partial<Call> = {}) => whyEnded(call({ endedAt: 'x', people: [person('me', 'LEFT'), person('ravi', state)], ...more }), 'me');
    expect(over('DECLINED')).toBe('declined');
    expect(over('MISSED')).toBe('noAnswer');
    expect(over('BUSY')).toBe('busy');
    expect(over('LEFT', { answeredAt: 'x' })).toBe('over');
  });
  it('shows the right words', () => {
    expect(statusKey('calling', call(), null, false)).toBe('calls.calling');
    expect(statusKey('calling', call({ people: [person('ravi', 'RINGING', { ringing: true })] }), null, false)).toBe('calls.ringing');
    expect(statusKey('talking', call(), null, true)).toBe('calls.reconnecting');
    expect(statusKey('ended', call(), 'busy', true)).toBe('calls.ended.busy');
  });
  it('counts the time', () => {
    expect([0, 65_000, 3_723_000, -5].map(clock)).toEqual(['0:00', '1:05', '1:02:03', '0:00']);
  });
  it('sorts the list of calls', () => {
    expect(historyKind(call(), 'me')).toBe('outgoing');
    expect(historyKind(call({ people: [person('ravi', 'MISSED')] }), 'ravi')).toBe('missed');
    expect(historyKind(call({ people: [person('ravi', 'DECLINED')] }), 'ravi')).toBe('incoming');
    expect(callAgainWith(call(), 'me')).toBe('ravi');
    expect(callAgainWith(call({ everyone: true }), 'me')).toBe('all');
  });
  it('plays voice at the ear, video on the speaker, and headphones first', () => {
    expect(defaultOutput(['speaker', 'earpiece'], false)).toBe('earpiece');
    expect(defaultOutput(['speaker', 'earpiece'], true)).toBe('speaker');
    expect(defaultOutput(['speaker', 'earpiece', 'bluetooth'], true)).toBe('bluetooth');
    expect(defaultOutput(['speaker'], false)).toBe('speaker'); // a tablet
  });
  it('lists who is not in the group call', () => {
    expect(notHere(call({ people: [person('me', 'JOINED'), person('ravi', 'DECLINED'), person('mina', 'JOINED')] }), ['me', 'mina']).map((p) => p.id)).toEqual(['ravi']);
    expect([1, 2, 3, 6].map(columns)).toEqual([1, 1, 2, 2]);
  });
});

describe('a call', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockRooms.length = 0;
    mockMicrophone = true;
    useSessionStore.setState({ user: { id: 'me', name: 'Asha' } as never });
    server.startCall.mockResolvedValue({ call: call(), room });
    server.getCall.mockResolvedValue({ call: call() });
    server.leaveCall.mockResolvedValue({ call: call() });
    server.stillInCall.mockResolvedValue({ call: call({ answeredAt: 'x', people: [person('me', 'JOINED'), person('ravi', 'JOINED')] }) });
  });
  afterEach(async () => {
    hangUp();
    await pass(10_000);
    closeEndedCall();
    jest.useRealTimers();
  });

  it('rings, connects, counts, and ends on both sides', async () => {
    void startCall(target);
    await pass(100);
    expect(now().phase).toBe('calling');
    expect(callPhone!.playCallSound).toHaveBeenLastCalledWith('ringback');
    mockRooms[0].handlers.onPeople([tile('ravi'), tile('me')]);
    expect(now()).toMatchObject({ phase: 'talking', since: expect.any(Number) });
    expect(callPhone!.playCallSound).toHaveBeenLastCalledWith('none');
    await toggleMic();
    expect(mockRooms[0].setMicrophone).toHaveBeenLastCalledWith(false);
    hangUp();
    await pass(100);
    expect(now()).toMatchObject({ phase: 'ended', reason: 'over' });
    expect(server.leaveCall).toHaveBeenCalledWith('c1', 'k1');
    expect(mockRooms[0].close).toHaveBeenCalled();
    await pass(3000);
    expect(callPhone!.endOngoingCall).toHaveBeenCalled();
  });

  it('tells that the other one declined', async () => {
    void startCall(target);
    await pass(100);
    server.getCall.mockResolvedValue({ call: call({ endedAt: 'x', people: [person('me', 'LEFT'), person('ravi', 'DECLINED')] }) });
    await pass(2100);
    expect(now()).toMatchObject({ phase: 'ended', reason: 'declined' });
    expect(server.leaveCall).not.toHaveBeenCalled(); // the server ended it
  });

  it('hanging up while it is still being sent leaves the call as soon as it exists', async () => {
    let answer: (v: { call: Call; room: api.CallRoom }) => void = () => {};
    server.startCall.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    void startCall(target);
    await pass(100);
    hangUp();
    answer({ call: call(), room });
    await pass(100);
    expect(server.leaveCall).toHaveBeenCalledWith('c1', 'k1');
    expect(mockRooms).toHaveLength(0);
  });

  it('comes back after the internet was gone', async () => {
    void startCall(target);
    await pass(100);
    mockRooms[0].handlers.onPeople([tile('ravi'), tile('me')]);
    const since = now().since;
    server.getCall.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', '')).mockResolvedValue({ call: call({ answeredAt: 'x' }) });
    server.answerCall.mockResolvedValue({ call: call({ answeredAt: 'x' }), room });
    mockRooms[0].handlers.onEnd('lost');
    await pass(10);
    expect(now().reconnecting).toBe(true);
    await pass(1500);
    expect(mockRooms).toHaveLength(2);
    mockRooms[1].handlers.onPeople([tile('ravi'), tile('me')]);
    expect(now()).toMatchObject({ phase: 'talking', reconnecting: false, since });
  });

  it('ends when the other phone stays away', async () => {
    void startCall(target);
    await pass(100);
    mockRooms[0].handlers.onPeople([tile('ravi'), tile('me')]);
    mockRooms[0].handlers.onPeople([tile('me')]);
    server.getCall.mockResolvedValue({ call: call({ answeredAt: 'x', people: [person('me', 'JOINED'), person('ravi', 'JOINED')] }) });
    await pass(30_000);
    expect(now().phase).toBe('talking');
    await pass(15_000);
    expect(now()).toMatchObject({ phase: 'ended', reason: 'lost' });
  });

  it('answered on another phone of the same person: stops here without ending the call', async () => {
    server.answerCall.mockResolvedValue({ call: call({ answeredAt: 'x' }), room });
    void answerCall({ ...target, callId: 'k1' });
    await pass(100);
    expect(callPhone!.stopRinging).toHaveBeenCalledWith('k1');
    mockRooms[0].handlers.onEnd('elsewhere');
    await pass(100);
    expect(now().reason).toBe('elsewhere');
    expect(server.leaveCall).not.toHaveBeenCalled();
  });

  it('without the microphone: no call, and whoever called is told', async () => {
    mockMicrophone = false;
    server.declineCall.mockResolvedValue({ call: call() });
    void answerCall({ ...target, callId: 'k1' });
    await pass(100);
    expect(now()).toMatchObject({ phase: 'ended', reason: 'noMicrophone' });
    expect(server.answerCall).not.toHaveBeenCalled();
    expect(server.declineCall).toHaveBeenCalledWith('c1', 'k1');
  });

  it('the other one is talking to somebody else', async () => {
    server.startCall.mockRejectedValue(new ApiError(409, 'PERSON_BUSY', ''));
    void startCall(target);
    await pass(100);
    expect(now()).toMatchObject({ phase: 'ended', reason: 'busy' });
    expect(callPhone!.playCallSound).toHaveBeenLastCalledWith('busy');
  });
});
