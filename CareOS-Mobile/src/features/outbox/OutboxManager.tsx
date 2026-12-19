import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSessionStore } from '@/store/session-store';

import { sendWaiting } from './outbox';
import { useMyEntries } from './store';

const TRY_EVERY_MS = 60 * 1000;

/** Runs once for the whole app, shows nothing: sends waiting entries as soon as there is internet. */
export function OutboxManager() {
  const signedIn = useSessionStore((s) => s.status === 'signedIn');
  const waiting = useMyEntries().some((e) => e.state === 'waiting');
  const active = signedIn && waiting;

  useEffect(() => {
    if (!active) return;
    // The phone's "can reach the internet" check is sometimes wrong, so only a missing connection stops a try.
    const tryNow = () =>
      void NetInfo.fetch().then((net) => {
        if (net.isConnected !== false) void sendWaiting();
      });
    tryNow();
    const timer = setInterval(tryNow, TRY_EVERY_MS);
    const offOnline = onlineManager.subscribe((online) => {
      if (online) tryNow();
    });
    const appState = AppState.addEventListener('change', (s) => {
      if (s === 'active') tryNow();
    });
    return () => {
      clearInterval(timer);
      offOnline();
      appState.remove();
    };
  }, [active]);

  return null;
}
