import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { AppRegistry, PermissionsAndroid, Platform } from 'react-native';
import type { ParseKeys } from 'i18next';
import { create } from 'zustand';

import * as api from '@/api/calls.api';
import type { Call, CallRoom } from '@/api/calls.api';
import { ApiError, getErrorMessageKey } from '@/api/errors';
import { queryClient } from '@/lib/query-client';
import { useSessionStore } from '@/store/session-store';

import { audioOutputs, CallRoomConnection, closeAudio, openAudio, selectOutput, type RoomEnd, type Tile } from './engine';
import { callPhone } from './phone';
import { defaultOutput, whyEnded, type EndReason, type Phase } from './state';

/** The one call of this phone. It lives here and not in a page, so it goes on while the person looks at other pages. */

const TICK_MS = 2_000;
const ALIVE_MS = 20_000;
/** The other phone lost its internet: so long the call waits for it. */
const WAIT_FOR_OTHER_MS = 40_000;
/** My phone lost its internet: so long it tries to come back. */
const COME_BACK_MS = 60_000;
/** Everybody else has left the group call. */
const ALONE_MS = 60_000;
/** How long the page says why it is over. */
export const SHOW_END_MS = 2_200;

export type ActiveCall = {
  circleId: string;
  /** "all" or a user id. */
  chatWith: string;
  name: string;
  photo: string | null;
  patientName: string;
  /** Started as a video call. Every call can turn the camera on. */
  video: boolean;
  incoming: boolean;
  callId: string | null;
  call: Call | null;
  phase: Phase;
  reason: EndReason | null;
  /** For `error`: what went wrong. */
  errorKey: ParseKeys | null;
  /** On this phone's clock: when somebody else was there for the first time. */
  since: number | null;
  tiles: Tile[];
  reconnecting: boolean;
  micOn: boolean;
  cameraOn: boolean;
  cameraFront: boolean;
  /** The phone does not allow the camera. */
  noCamera: boolean;
  outputs: string[];
  output: string | null;
};
export type CallTarget = Pick<ActiveCall, 'circleId' | 'chatWith' | 'name' | 'patientName' | 'video'> & { photo?: string | null };

export const useCall = create<{ active: ActiveCall | null }>(() => ({ active: null }));

/** Everything that belongs to the running call and is not shown. A new object per call: old answers are then ignored. */
type Session = { room: CallRoomConnection | null; timer?: ReturnType<typeof setInterval>; busy: boolean; aliveAt: number; aloneSince: number | null; comingBack: boolean; choseOutput: boolean; done: () => void };
let session: Session | null = null;

const active = () => useCall.getState().active;
const update = (change: Partial<ActiveCall>) => useCall.setState(({ active: a }) => ({ active: a && { ...a, ...change } }));
const myId = () => useSessionStore.getState().user?.id;
export const isInCall = () => !!active() && active()!.phase !== 'ended';

// Android runs timers in the background only while such a task is open. It ends together with the call.
if (Platform.OS === 'android' && callPhone) {
  AppRegistry.registerHeadlessTask('CareosCall', () => () => new Promise<void>((resolve) => {
    if (!session) return resolve();
    const { done } = session;
    session.done = () => (done(), resolve());
  }));
}

function begin(target: CallTarget, more: Partial<ActiveCall>): Session {
  const mine: Session = { room: null, busy: false, aliveAt: Date.now(), aloneSince: null, comingBack: false, choseOutput: false, done: () => {} };
  session = mine;
  useCall.setState({
    active: {
      ...target,
      photo: target.photo ?? null,
      incoming: false,
      callId: null,
      call: null,
      phase: 'starting',
      reason: null,
      errorKey: null,
      since: null,
      tiles: [],
      reconnecting: false,
      micOn: true,
      cameraOn: false,
      cameraFront: true,
      noCamera: false,
      outputs: [],
      output: null,
      ...more,
    },
  });
  return mine;
}

/** Call one person or everyone. The page /call shows how it goes, also when it does not work. */
export async function startCall(target: CallTarget) {
  if (isInCall()) return;
  callPhone?.clearMissedCalls();
  const mine = begin(target, {});
  await run(mine, () => api.startCall(target.circleId, target.chatWith, target.video), true);
}

/** Take a call that rings here, or come into a group call that is going on. */
export async function answerCall(target: CallTarget & { callId: string }) {
  if (isInCall()) return;
  callPhone?.stopRinging(target.callId);
  const { callId, ...rest } = target;
  const mine = begin(rest, { incoming: true, callId, phase: 'connecting' });
  await run(mine, () => api.answerCall(target.circleId, callId), false);
}

async function run(mine: Session, join: () => Promise<{ call: Call; room: CallRoom }>, calling: boolean) {
  const gone = () => session !== mine;
  if (!callPhone) return finish('needsApp');
  const phone = callPhone;
  try {
    if (!(await allowed(getRecordingPermissionsAsync, requestRecordingPermissionsAsync))) return gone() ? undefined : finish('noMicrophone');
    if (gone()) return;
    const camera = active()!.video && (await allowed(ImagePicker.getCameraPermissionsAsync, ImagePicker.requestCameraPermissionsAsync));
    if (gone()) return;
    update({ noCamera: active()!.video && !camera, cameraOn: camera });
    showOnPhone();
    phone.keepAppAwake();
    // The page of the call shows first: loading what a call needs takes a moment on cheap phones.
    await new Promise((next) => setTimeout(next, 50));
    if (gone()) return;
    await openAudio(active()!.video);
    if (gone()) return void closeAudio();
    void refreshOutputs(true);

    const { call, room } = await join();
    if (gone()) return void api.leaveCall(call.circleId, call.id).catch(() => {}); // hung up meanwhile
    update({ call, callId: call.id, phase: calling && !call.answeredAt ? 'calling' : 'connecting' });
    showOnPhone();
    if (active()!.phase === 'calling') phone.playCallSound('ringback');
    mine.timer = setInterval(() => void tick(mine), TICK_MS);

    mine.room = connection(mine);
    await mine.room.connect(room);
    if (gone()) return;
    await publish(mine);
  } catch (error) {
    if (gone()) return;
    // The other one hung up in this very moment, or the internet is weak: ask the server, and try again.
    if (mine.room && !(error instanceof ApiError)) return void onRoomEnd(mine, 'lost');
    fail(error);
  }
}

async function allowed(get: () => Promise<{ granted: boolean }>, ask: () => Promise<{ granted: boolean }>) {
  return (await get()).granted || (await ask()).granted;
}

function connection(mine: Session) {
  const current = () => session === mine;
  return new CallRoomConnection({
    onPeople: (tiles) => current() && onPeople(mine, tiles),
    onReconnecting: (reconnecting) => current() && update({ reconnecting }),
    onEnd: (why) => current() && void onRoomEnd(mine, why),
  });
}

async function publish({ room }: Session) {
  await room?.setMicrophone(active()?.micOn ?? true);
  if (!active()?.cameraOn) return;
  // Without a camera (used by another app, broken) it is still a call.
  await room?.setCamera(true).catch(() => update({ cameraOn: false }));
}

function onPeople(mine: Session, tiles: Tile[]) {
  const somebody = tiles.some((p) => !p.isMe);
  const a = active()!;
  mine.aloneSince = somebody ? null : (mine.aloneSince ?? Date.now());
  if (somebody && a.phase !== 'talking') {
    callPhone?.playCallSound('none');
    update({ tiles, phase: 'talking', since: a.since ?? Date.now() });
    showOnPhone();
    return;
  }
  update({ tiles });
}

/** The room was closed under us: the call is over, or only this phone lost its internet. */
async function onRoomEnd(mine: Session, why: RoomEnd) {
  if (why === 'elsewhere') return finish('elsewhere', { tell: false });
  const a = active()!;
  if (!a.callId || mine.comingBack) return;
  mine.comingBack = true;
  update({ reconnecting: true, tiles: a.tiles.filter((p) => p.isMe).map((p) => ({ ...p, video: null })) });
  await mine.room?.close().catch(() => {});
  const until = Date.now() + COME_BACK_MS;
  for (let wait = 1000; Date.now() < until; wait = Math.min(wait * 2, 8000)) {
    try {
      const { call } = await api.getCall(a.circleId, a.callId);
      if (session !== mine) return;
      if (call.endedAt) return finish(whyEnded(call, myId()), { tell: false });
      const { room } = await api.answerCall(a.circleId, a.callId);
      if (session !== mine) return;
      mine.room = connection(mine);
      await mine.room.connect(room);
      if (session !== mine) return;
      await publish(mine);
      mine.comingBack = false;
      return update({ reconnecting: false });
    } catch (error) {
      if (session !== mine) return;
      if (error instanceof ApiError && !error.isNetworkError && error.status < 500) return finish('over', { tell: false });
      await new Promise((next) => setTimeout(next, wait));
      if (session !== mine) return;
    }
  }
  finish('lost');
}

/** Every 2 seconds. While it rings, or somebody is missing, ask how it is; otherwise only say "still here" now and then. */
async function tick(mine: Session) {
  const a = active();
  if (session !== mine || !a?.callId || mine.busy) return;
  const alone = mine.aloneSince ? Date.now() - mine.aloneSince : 0;
  if (a.since && a.chatWith !== 'all' && alone > WAIT_FOR_OTHER_MS) return finish('lost');
  if ((a.since || a.incoming) && a.chatWith === 'all' && alone > ALONE_MS && !a.call?.people.some((p) => p.state === 'RINGING')) return finish('over');

  void refreshOutputs();

  const alive = Date.now() - mine.aliveAt >= ALIVE_MS;
  const ringing = a.call?.people.some((p) => p.state === 'RINGING');
  if (!alive && !ringing && a.phase === 'talking' && !alone) return;
  mine.busy = true;
  try {
    const { call } = await (alive ? api.stillInCall : api.getCall)(a.circleId, a.callId);
    if (session !== mine) return;
    if (alive) mine.aliveAt = Date.now();
    if (call.endedAt) return finish(whyEnded(call, myId()), { call, tell: false });
    update({ call });
    if (call.answeredAt && a.phase === 'calling') {
      callPhone?.playCallSound('none');
      update({ phase: 'connecting' });
    }
  } catch (error) {
    // Removed from the family, or the call is gone. A weak internet is tried again.
    if (session === mine && error instanceof ApiError && [403, 404].includes(error.status)) finish('over', { tell: false });
  } finally {
    mine.busy = false;
  }
}

function fail(error: unknown) {
  if (__DEV__) console.log('[call]', error);
  if (error instanceof ApiError && error.code === 'PERSON_BUSY') return finish('busy', { tell: false });
  if (error instanceof ApiError && error.code === 'CALL_OVER') return finish('over', { tell: false });
  if (error instanceof ApiError) return finish('error', { errorKey: getErrorMessageKey(error) });
  finish('error', { errorKey: 'calls.failed' });
}

export const hangUp = () => {
  if (isInCall()) finish('over');
};

/** Ends everything here, and tells the server unless it already knows. */
function finish(reason: EndReason, { call, errorKey = null, tell = true }: { call?: Call; errorKey?: ParseKeys | null; tell?: boolean } = {}) {
  const mine = session;
  const a = active();
  if (!mine || !a) return;
  session = null;
  clearInterval(mine.timer);
  useCall.setState({ active: { ...a, call: call ?? a.call, phase: 'ended', reason, errorKey, tiles: [], reconnecting: false } });
  callPhone?.playCallSound(reason === 'busy' || reason === 'declined' ? 'busy' : a.callId ? 'end' : 'none');
  const told = (async () => {
    await mine.room?.close().catch(() => {});
    if (callPhone && reason !== 'needsApp') await Promise.resolve(closeAudio()).catch(() => {});
    // Not even in it yet: then this phone does not take the call, and the caller must know.
    if (tell && a.callId) await tellServer(() => (a.call ? api.leaveCall : api.declineCall)(a.circleId, a.callId!));
    void queryClient.invalidateQueries({ queryKey: ['calls', a.circleId] });
  })();
  // After the last tone. The phone is locked again if the call was taken over the lock screen.
  setTimeout(() => {
    if (!session) {
      callPhone?.playCallSound('none');
      callPhone?.endOngoingCall();
    }
    // Last of all: behind another app, no timer runs any more after this.
    void told.finally(mine.done);
  }, SHOW_END_MS - 400);
}

/** If this does not reach the server, it notices by itself after a while that this phone is gone. */
async function tellServer(send: () => Promise<unknown>) {
  for (const wait of [0, 1500, 4000]) {
    await new Promise((next) => setTimeout(next, wait));
    try {
      return void (await send());
    } catch (error) {
      if (error instanceof ApiError && !error.isNetworkError) return;
    }
  }
}

/** The page has said why it is over. */
export const closeEndedCall = () => {
  if (active()?.phase === 'ended') useCall.setState({ active: null });
};

/** The running call at the top of the phone. */
function showOnPhone() {
  const a = active()!;
  callPhone?.showOngoingCall(
    { callId: a.callId ?? '-', circleId: a.circleId, personId: a.chatWith, actorName: a.name, patientName: a.patientName, video: a.cameraOn, everyone: a.chatWith === 'all' },
    a.since ?? 0,
  );
}

export async function toggleMic() {
  const micOn = !active()!.micOn;
  update({ micOn });
  await session?.room?.setMicrophone(micOn).catch(() => update({ micOn: !micOn }));
}

/** Also turns a voice call into a video call. */
export async function toggleCamera() {
  const a = active()!;
  const mine = session;
  if (!a.cameraOn && !(await allowed(ImagePicker.getCameraPermissionsAsync, ImagePicker.requestCameraPermissionsAsync))) return update({ noCamera: true });
  if (session !== mine) return;
  const cameraOn = !a.cameraOn;
  update({ cameraOn, noCamera: false });
  showOnPhone();
  // Somebody who shows their picture holds the phone in front of them.
  if (cameraOn && a.output === 'earpiece') await chooseOutput('speaker');
  await mine?.room?.setCamera(cameraOn).catch(() => update({ cameraOn: !cameraOn }));
}

export async function flipCamera() {
  const front = await session?.room?.flipCamera().catch(() => undefined);
  if (front !== undefined) update({ cameraFront: front });
}

export async function chooseOutput(output: string) {
  if (session) session.choseOutput = true;
  update({ output });
  await selectOutput(output);
}

/** Headphones can be plugged in and taken away during the call. */
export async function refreshOutputs(first = false) {
  const a = active();
  if (!a || !callPhone) return;
  const outputs = await audioOutputs().catch(() => [] as string[]);
  const now = active();
  if (!now || now.phase === 'ended' || !outputs.length) return;
  const added = outputs.find((o) => !now.outputs.includes(o) && (o === 'bluetooth' || o === 'headset'));
  // At the start Android may name only the speaker, so until the person chooses, look again each time.
  const output = first || !session?.choseOutput || !now.output || !outputs.includes(now.output) || added ? defaultOutput(outputs, now.video || now.cameraOn) : now.output;
  if (output !== now.output || outputs.join() !== now.outputs.join()) update({ outputs, output });
  if (output && output !== now.output && !first) await selectOutput(output);
}

const ASKED_BLUETOOTH = 'careos-asked-bluetooth';
/** Asked once, after the first call: without it Android does not offer Bluetooth headphones. */
export async function askForBluetooth() {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 31 || (await AsyncStorage.getItem(ASKED_BLUETOOTH))) return;
  await AsyncStorage.setItem(ASKED_BLUETOOTH, '1');
  await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT).catch(() => {});
}
