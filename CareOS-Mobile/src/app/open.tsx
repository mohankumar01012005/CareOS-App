import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { LoadingState, Screen } from '@/components/ui';
import { useCircles } from '@/features/circles/use-circles';
import { useSessionStore } from '@/store/session-store';

/** Where a tap on a home screen widget lands: choose that patient, then show the tab. */
export default function OpenScreen() {
  const { to, circleId } = useLocalSearchParams<{ to?: string; circleId?: string }>();
  const circles = useCircles();
  const active = useSessionStore((s) => s.activeCircleId);
  const setActiveCircle = useSessionStore((s) => s.setActiveCircle);
  const change = !!circleId && circleId !== active && !!circles.data?.some((c) => c.id === circleId);

  useEffect(() => {
    if (change) setActiveCircle(circleId);
  }, [change, circleId, setActiveCircle]);

  if (change || circles.isPending) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }
  return <Redirect href={to === 'tasks' ? '/tasks' : to === 'medicines' ? '/medicines' : '/home'} />;
}
