import { useEffect, useState } from 'react';
import { RefreshControl, type RefreshControlProps } from 'react-native';

/** Long enough for the loading to begin after the pull. */
const SETTLE_MS = 500;

/**
 * Pull to refresh. The spinner only shows when somebody pulled: the app also reloads by itself (after
 * every tap, and when family members change something), and then nothing should drop over the page.
 */
export function PullRefresh({ refreshing, onRefresh, ...rest }: RefreshControlProps) {
  const [pulled, setPulled] = useState(false);
  useEffect(() => {
    if (!pulled || refreshing) return;
    const timer = setTimeout(() => setPulled(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [pulled, refreshing]);

  return (
    <RefreshControl
      {...rest}
      refreshing={pulled}
      onRefresh={() => {
        setPulled(true);
        onRefresh?.();
      }}
    />
  );
}
