import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { LoadingState, Screen } from '@/components/ui';
import { useCircles } from '@/features/circles/use-circles';
import { useMarkRead } from '@/features/notifications/use-notifications';
import { useSessionStore } from '@/store/session-store';

/** So long "See and help" leads to the SOS. Later the red bar on Today does, if it is still open. */
const SOS_LINK_MS = 10 * 60 * 1000;

/** Where a tap on a home screen widget or on the SOS alarm lands: choose that patient, then show the page. */
export default function OpenScreen() {
  const { to, circleId, sosId, notificationId, at } = useLocalSearchParams<{
    to?: string;
    circleId?: string;
    sosId?: string;
    notificationId?: string;
    at?: string;
  }>();
  const { mutate: markRead } = useMarkRead();
  // When Android closed the app meanwhile, it opens it with the same link again: hours later that is not wanted.
  const [recent] = useState(() => Date.now() - Number(at) < SOS_LINK_MS);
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

  if (change || circles.isPending) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }
  if (to === 'sos' && sosId && recent) return <Redirect href={{ pathname: '/sos/[id]', params: { id: sosId } }} />;
  return <Redirect href={to === 'tasks' ? '/tasks' : to === 'medicines' ? '/medicines' : '/home'} />;
}
