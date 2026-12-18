import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getMe, logoutOnServer, type AuthResult, type User } from '@/api/auth.api';
import { onSessionExpired } from '@/api/client';
import { ApiError, SESSION_ENDED_CODES } from '@/api/errors';
import { tokenStorage } from '@/api/token-storage';
import { unregisterForPush } from '@/features/notifications/device';
import { queryClient, queryPersister } from '@/lib/query-client';

/**
 * Who is logged in and which patient (care circle) they are looking at.
 *
 * - Tokens live in SecureStore (see token-storage). Only the non-secret user profile and the
 *   active circle id are saved here, so the app can open straight to Home even with no internet.
 * - `status` drives the protected routes in `app/_layout.tsx`.
 */

type Status = 'booting' | 'signedIn' | 'signedOut';

type SessionState = {
  status: Status;
  user: User | null;
  activeCircleId: string | null;
  /** Invite opened before logging in — finished after login. Not saved to the phone. */
  pendingInviteToken: string | null;

  bootstrap: () => Promise<void>;
  signIn: (result: AuthResult) => Promise<void>;
  signOut: (options?: { callServer?: boolean }) => Promise<void>;
  setActiveCircle: (circleId: string | null) => void;
  /** After editing my profile. */
  setUser: (user: User) => void;
  setPendingInvite: (token: string | null) => void;
};

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      status: 'booting',
      user: null,
      activeCircleId: null,
      pendingInviteToken: null,

      bootstrap: async () => {
        const tokens = await tokenStorage.get();
        if (!tokens) {
          set({ status: 'signedOut', user: null });
          return;
        }

        const cachedUser = get().user;
        if (cachedUser) {
          // Open the app immediately with the saved profile; confirm with the server in the background.
          set({ status: 'signedIn' });
          getMe()
            .then((user) => set({ user }))
            .catch(() => {
              // Network errors: stay signed in with cached data.
              // Session-ended errors: the API client already fired onSessionExpired → signOut.
            });
          return;
        }

        // Tokens but no saved profile (rare): we must ask the server.
        try {
          const user = await getMe();
          set({ status: 'signedIn', user });
        } catch (error) {
          if (error instanceof ApiError && (SESSION_ENDED_CODES.has(error.code) || error.status === 401)) {
            await get().signOut({ callServer: false });
          } else {
            // Offline on first start after login — still let them in; screens show offline states.
            set({ status: 'signedIn' });
          }
        }
      },

      signIn: async ({ user, tokens }) => {
        await tokenStorage.set({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
        // A different person may log in on a shared family phone — never show the last person's data.
        const previous = get().user;
        if (previous && previous.id !== user.id) {
          queryClient.clear();
          set({ activeCircleId: null });
        }
        set({ status: 'signedIn', user });
      },

      signOut: async ({ callServer = true } = {}) => {
        if (callServer) {
          await unregisterForPush();
          await logoutOnServer();
        }
        await tokenStorage.clear();
        queryClient.clear();
        await queryPersister.removeClient();
        set({ status: 'signedOut', user: null, activeCircleId: null, pendingInviteToken: null });
      },

      setActiveCircle: (activeCircleId) => set({ activeCircleId }),
      setUser: (user) => set({ user }),
      setPendingInvite: (pendingInviteToken) => set({ pendingInviteToken }),
    }),
    {
      name: 'careos-session',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ user: s.user, activeCircleId: s.activeCircleId }),
    },
  ),
);

// When the API client finds the login is no longer valid (refresh failed), log out locally.
onSessionExpired(() => {
  if (useSessionStore.getState().status === 'signedIn') {
    useSessionStore.getState().signOut({ callServer: false });
  }
});
