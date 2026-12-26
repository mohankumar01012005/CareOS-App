import { useTranslation } from 'react-i18next';
import { create } from 'zustand';

import { ConfirmDialog } from '@/components/ui';

export const useAccountDeleted = create<{ shown: boolean }>(() => ({ shown: false }));

/** "Your account has been deleted." Lives in the root layout, because the page that asked for it is gone by then. */
export function AccountDeletedDialog() {
  const { t } = useTranslation();
  const shown = useAccountDeleted((s) => s.shown);
  const close = () => useAccountDeleted.setState({ shown: false });
  return (
    <ConfirmDialog
      notice
      visible={shown}
      icon="check"
      title={t('account.deletedTitle')}
      message={t('account.deleted')}
      confirmLabel={t('common.ok')}
      onConfirm={close}
      onCancel={close}
    />
  );
}
