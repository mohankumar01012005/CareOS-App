import { usePathname } from 'expo-router';
import { useEffect } from 'react';

import { useActiveCircle } from '@/features/circles/use-circles';
import { useSessionStore } from '@/store/session-store';

import { askForBluetooth, closeEndedCall, hangUp, SHOW_END_MS, useCall } from './call';
import { callPhone } from './phone';
import { closesByItself } from './state';
import { useOpenCalls } from './use-calls';

/** Runs once for the whole app, shows nothing: ringing without a push, and what the phone does during a call. */
export function CallManager() {
  const signedIn = useSessionStore((s) => s.status === 'signedIn');
  useRunningCall(signedIn);
  return signedIn ? <RingWithoutPush /> : null;
}

/** Notifications are off, or the push did not come: while CareOS is open it finds the call by itself. */
function RingWithoutPush() {
  const { circle } = useActiveCircle();
  const myId = useSessionStore((s) => s.user?.id);
  const calls = useOpenCalls(circle?.id ?? '');
  const patientName = circle?.careRecipient?.fullName ?? circle?.name ?? '';
  useEffect(() => {
    for (const c of calls) {
      if (!c.people.some((p) => p.id === myId && p.state === 'RINGING') || c.ringSeconds < 3) continue;
      callPhone?.ringCall({
        callId: c.id,
        circleId: c.circleId,
        personId: c.startedBy.id ?? '',
        actorName: c.startedBy.name ?? '',
        patientName,
        video: c.video,
        everyone: c.everyone,
        slip: c.slip,
        seconds: c.ringSeconds,
      });
    }
  }, [calls, myId, patientName]);
  return null;
}

function useRunningCall(signedIn: boolean) {
  const pathname = usePathname();
  const active = useCall((s) => s.active);
  const phase = active?.phase;
  const reason = active?.reason;
  const running = !!active && phase !== 'ended';
  const picture = running && (active.cameraOn || active.tiles.some((p) => p.video));
  const atEar = running && !picture && active.output === 'earpiece';

  useEffect(() => {
    const sub = callPhone?.addListener('onHangUp', hangUp);
    return () => sub?.remove();
  }, []);
  useEffect(() => void callPhone?.setAtEar(atEar), [atEar]);
  useEffect(() => void callPhone?.setScreenOn(picture), [picture]);
  useEffect(() => {
    if (!signedIn) hangUp();
  }, [signedIn]);

  // "Call ended" for a moment. What needs an answer (call again?) stays, but only on its own page.
  const leaves = phase === 'ended' && (closesByItself(reason ?? 'over') || pathname !== '/call');
  const talked = !!active?.since;
  useEffect(() => {
    if (!leaves) return;
    const timer = setTimeout(() => {
      closeEndedCall();
      if (talked && !callPhone?.isPhoneLocked()) void askForBluetooth();
    }, SHOW_END_MS);
    return () => clearTimeout(timer);
  }, [leaves, talked]);
}
