import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfirmDialog } from '@/components/ui';
import { useMyEntries } from '@/features/outbox/store';
import { useSessionStore } from '@/store/session-store';

/**
 * Every Log out in the app asks first, with the same popup: call `askLogout` and draw `logoutDialog`.
 * Afterwards useStartAfterLogout opens the start page.
 */
export function useLogout() {
  const { t } = useTranslation();
  const signOut = useSessionStore((s) => s.signOut);
  const notSent = useMyEntries().filter((e) => e.state === 'waiting').length;
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const logout = () => {
    setLeaving(true);
    void signOut().finally(() => {
      setLeaving(false);
      setAsking(false);
    });
  };

  const logoutDialog = (
    <ConfirmDialog
      visible={asking}
      icon="logout"
      title={t('auth.logoutConfirmTitle')}
      message={[t('auth.logoutConfirmMessage'), notSent ? t('outbox.logout', { count: notSent }) : null].filter(Boolean).join('\n\n')}
      confirmLabel={t('auth.logout')}
      working={leaving}
      onConfirm={logout}
      onCancel={() => setAsking(false)}
    />
  );

  return { askLogout: () => setAsking(true), logoutDialog };
}
