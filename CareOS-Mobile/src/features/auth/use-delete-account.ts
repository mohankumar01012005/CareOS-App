import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, Platform } from 'react-native';

import { deleteAccount } from '@/api/auth.api';
import { useOutbox } from '@/features/outbox/store';
import { useSessionStore } from '@/store/session-store';

type Proof = Parameters<typeof deleteAccount>[0];

/** Delete my account: `confirm(proof)` asks once more, then deletes, clears the phone and goes to the start page. */
export function useDeleteAccount() {
  const { t } = useTranslation();
  const signOut = useSessionStore((s) => s.signOut);

  const remove = useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => {
      // The server already removed this phone's logins and push; just clear the phone.
      useOutbox.getState().removeUser(useSessionStore.getState().user?.id ?? '');
      void signOut({ callServer: false }).then(() => router.replace('/'));
      const message = t('account.deleted');
      if (Platform.OS === 'web') globalThis.alert?.(message);
      else Alert.alert(t('account.deletedTitle'), message);
    },
  });

  const confirm = (proof: Proof) => {
    const run = () => remove.mutate(proof);
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(t('account.confirmMessage'))) run();
      return;
    }
    Alert.alert(t('account.confirmTitle'), t('account.confirmMessage'), [
      { text: t('common.back'), style: 'cancel' },
      { text: t('account.deleteForever'), style: 'destructive', onPress: run },
    ]);
  };

  return { remove, confirm };
}
