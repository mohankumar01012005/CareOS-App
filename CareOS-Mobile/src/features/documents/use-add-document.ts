import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, Linking } from 'react-native';

import type { DocCategory } from '@/api/documents.api';

import { chooseFile, takePhoto, type PickResult } from './pick';

/** Take a photo or choose a file, then open the "Save document" page with it. Problems go to `onProblem`. */
export function useAddDocument(onProblem: (message: string) => void) {
  const { t } = useTranslation();
  return async (how: 'camera' | 'file', category?: DocCategory | null) => {
    let result: PickResult;
    try {
      result = how === 'camera' ? await takePhoto() : await chooseFile();
    } catch {
      onProblem(t('docs.pickFailed'));
      return;
    }
    if (!result) return;
    if ('error' in result) {
      if (result.error === 'denied') {
        Alert.alert(t('docs.cameraDeniedTitle'), t('docs.cameraDenied'), [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('docs.openSettings'), onPress: () => Linking.openSettings() },
        ]);
      } else {
        onProblem(t('docs.tooBig'));
      }
      return;
    }
    const f = result.file;
    router.push({
      pathname: '/documents/add',
      params: { uri: f.uri, name: f.name, mime: f.mimeType, size: f.size ? String(f.size) : '', category: category ?? '' },
    });
  };
}
