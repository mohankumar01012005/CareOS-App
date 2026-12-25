import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';

import { useLogout } from './LogoutDialog';

/** Log out (asks first), for screens without the More tab and for "Log out and continue". */
export function LogoutButton({ title }: { title?: string }) {
  const { t } = useTranslation();
  const { askLogout, logoutDialog } = useLogout();
  return (
    <>
      <Button title={title ?? t('auth.logout')} icon="logout" variant="secondary" onPress={askLogout} />
      {logoutDialog}
    </>
  );
}
