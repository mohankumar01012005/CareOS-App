import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useSessionStore } from '@/store/session-store';

/**
 * After every logout (button, deleted account, or a login that ended by itself) go to the start page.
 * The page that was open is for logged-in people only, so without this the screen stays empty.
 */
export function useStartAfterLogout() {
  const signedIn = useSessionStore((s) => s.status === 'signedIn');
  const pathname = usePathname();
  // The page that was open while logged in, or null when nobody was.
  const openPage = useRef<string | null>(null);

  useEffect(() => {
    if (signedIn) {
      openPage.current = pathname;
      return;
    }
    const page = openPage.current;
    openPage.current = null;
    // "Log out and continue" on an invite stays on that invite.
    if (page !== null && !page.startsWith('/invite')) router.replace('/');
  }, [signedIn, pathname]);
}
