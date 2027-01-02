import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { EVERYONE } from '@/api/chat.api';
import { LoadingState, Screen } from '@/components/ui';
import { answerCall, isInCall, startCall } from '@/features/calls/call';
import { useCircles } from '@/features/circles/use-circles';
import { useMarkRead } from '@/features/notifications/use-notifications';
import { useSessionStore } from '@/store/session-store';

/** So long "See and help" leads to the SOS. Later the red bar on Today does, if it is still open. */
const SOS_LINK_MS = 10 * 60 * 1000;
/** The same for "Accept" and "Call back". */
const CALL_LINK_MS = 2 * 60 * 1000;

/** Where a tap on a home screen widget, on the SOS alarm or on a call lands: choose that patient, then show the page. */
export default function OpenScreen() {
  const { to, circleId, sosId, notificationId, at, ...call } = useLocalSearchParams<{
    to?: string;
    circleId?: string;
    sosId?: string;
    notificationId?: string;
    at?: string;
    callId?: string;
    with?: string;
    name?: string;
    patient?: string;
    video?: string;
  }>();
  const { mutate: markRead } = useMarkRead();
  // When Android closed the app meanwhile, it opens it with the same link again: hours later that is not wanted.
  const [age] = useState(() => Date.now() - Number(at));
  const recent = age < SOS_LINK_MS;
  const circles = useCircles();
  const active = useSessionStore((s) => s.activeCircleId);
  const setActiveCircle = useSessionStore((s) => s.setActiveCircle);
  const change = !!circleId && circleId !== active && !!circles.data?.some((c) => c.id === circleId);

  useEffect(() => {
    if (change) setActiveCircle(circleId);
  }, [change, circleId, setActiveCircle]);

  // The alarm took the place of the notification, so opening it counts as reading it.
  useEffect(() => {
    if (notificationId) markRead([notificationId]);
  }, [notificationId, markRead]);

  // The caller waits: answering needs nothing but the call itself.
  const { callId, with: chatWith, name = '', patient: patientName = '', video } = call;
  const callAction = age < CALL_LINK_MS && circleId && chatWith && (to === 'callback' || (to === 'call' && callId)) ? to : null;
  useEffect(() => {
    if (!callAction || !circleId || !chatWith || isInCall()) return;
    const target = { circleId, chatWith, name: chatWith === EVERYONE ? '' : name, patientName, video: video === '1' };
    if (callAction === 'call' && callId) void answerCall({ ...target, callId });
    else if (callAction === 'callback') void startCall(target);
  }, [callAction, circleId, chatWith, callId, name, patientName, video]);

  if (callAction || (to === 'ongoing' && isInCall())) return <Redirect href="/call" />;
  if (change || circles.isPending) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }
  if (to === 'sos' && sosId && recent) return <Redirect href={{ pathname: '/sos/[id]', params: { id: sosId } }} />;
  if (to === 'calls' || to === 'call' || to === 'callback') return <Redirect href="/calls" />;
  return <Redirect href={to === 'tasks' ? '/tasks' : to === 'medicines' ? '/medicines' : '/home'} />;
}
