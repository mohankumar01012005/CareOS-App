import { useEffect, useSyncExternalStore } from 'react';

import { useSessionStore } from '@/store/session-store';
import { useSettingsStore } from '@/store/settings-store';

const subscribe = (onChange: () => void) => {
  const a = useSettingsStore.persist.onFinishHydration(onChange);
  const b = useSessionStore.persist.onFinishHydration(onChange);
  return () => {
    a();
    b();
  };
};
const getSnapshot = () => useSettingsStore.persist.hasHydrated() && useSessionStore.persist.hasHydrated();

/** True once saved settings (language etc.) and the saved session have been loaded from the phone. */
export function useSettingsHydrated() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * True once the app knows the language and whether someone is logged in.
 * Until then the splash screen stays up, so nothing flickers.
 */
export function useAppReady() {
  const hydrated = useSettingsHydrated();
  const status = useSessionStore((s) => s.status);

  useEffect(() => {
    if (hydrated && useSessionStore.getState().status === 'booting') {
      useSessionStore.getState().bootstrap();
    }
  }, [hydrated]);

  return hydrated && status !== 'booting';
}
