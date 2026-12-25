import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';
import { useSessionStore } from '@/store/session-store';

/** Log out for screens without the More tab. Turns while the server is told, which can take a moment. */
export function LogoutButton() {
  const { t } = useTranslation();
  const signOut = useSessionStore((s) => s.signOut);
  const [leaving, setLeaving] = useState(false);

  const logout = () => {
    setLeaving(true);
    void signOut().finally(() => setLeaving(false));
  };

  return <Button title={t('auth.logout')} icon="logout" variant="secondary" loading={leaving} onPress={logout} />;
}
