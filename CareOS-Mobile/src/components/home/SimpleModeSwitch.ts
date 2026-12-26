import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { useSettingsStore } from '@/store/settings-store';

/** Asks, then shows the one big screen on this phone (left again from there with a long press). */
export function useSimpleModeSwitch() {
  const { t } = useTranslation();
  const setSimpleMode = useSettingsStore((s) => s.setSimpleMode);
  return () =>
    Alert.alert(t('more.simpleModeTitle'), t('more.simpleModeConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('more.simpleModeOn'),
        onPress: () => {
          setSimpleMode(true);
          router.replace('/simple');
        },
      },
    ]);
}
