import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { deleteAccount } from '@/api/auth.api';
import { useAccountDeleted } from '@/components/auth/AccountDeletedDialog';
import { useConfirm } from '@/components/ui';
import { useOutbox } from '@/features/outbox/store';
import { useSessionStore } from '@/store/session-store';

type Proof = Parameters<typeof deleteAccount>[0];

/** Delete my account: `confirm(proof)` asks once more (draw `confirmDialog`), then deletes, clears the phone and goes to the start page. */
export function useDeleteAccount() {
  const { t } = useTranslation();
  const signOut = useSessionStore((s) => s.signOut);

  const remove = useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => {
      // The server already removed this phone's logins and push; just clear the phone.
      useOutbox.getState().removeUser(useSessionStore.getState().user?.id ?? '');
      void signOut({ callServer: false });
      useAccountDeleted.setState({ shown: true });
    },
  });

  const { ask, confirmDialog } = useConfirm();
  const confirm = (proof: Proof) =>
    ask({
      icon: 'delete',
      title: t('account.confirmTitle'),
      message: t('account.confirmMessage'),
      confirmLabel: t('account.deleteForever'),
      cancelLabel: t('common.back'),
      onConfirm: () => remove.mutate(proof),
    });

  return { remove, confirm, confirmDialog };
}
