import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { DocDetails } from '@/components/documents/DocDetails';
import { EntryButtons } from '@/components/entries/EntryButtons';
import { AppText, Button, ErrorState, LoadingState, Notice, Screen, TopBar } from '@/components/ui';
import { Spacing, cardSurface } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useDocument, useOpenDocument } from '@/features/documents/use-documents';
import { makeStyles } from '@/hooks/use-theme';

/** One document on its own page: everything about it, and its file. */
export default function DocumentScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const circleId = useActiveCircle().circle?.id ?? '';
  const doc = useDocument(circleId, id);
  const open = useOpenDocument(circleId);
  const [problem, setProblem] = useState<string | null>(null);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/documents'));

  const openFile = () => {
    setProblem(null);
    open.mutate(id, {
      onSuccess: (link) => void WebBrowser.openBrowserAsync(link.downloadUrl).catch(() => setProblem(t('docs.openFailed'))),
      onError: (e) => setProblem(t(getErrorMessageKey(e))),
    });
  };

  let body;
  if (doc.data) {
    body = (
      <>
        <View style={styles.card}>
          <AppText variant="title">{doc.data.title}</AppText>
          <DocDetails doc={doc.data} />
        </View>
        {problem ? <Notice tone="warning" message={problem} /> : null}
        <Button title={t('docs.open')} icon="openInNew" loading={open.isPending} onPress={openFile} />
        <EntryButtons entry={{ kind: 'DOCUMENT', record: doc.data }} onRemoved={goBack} />
      </>
    );
  } else if (doc.isError) {
    body = <ErrorState message={t(getErrorMessageKey(doc.error))} onRetry={() => doc.refetch()} retrying={doc.isFetching} />;
  } else {
    body = <LoadingState />;
  }
  return <Screen header={<TopBar title={t('chat.share.kinds.DOCUMENT')} onBack={goBack} />}>{body}</Screen>;
}

const useStyles = makeStyles((colors) => ({
  card: { ...cardSurface(colors), gap: Spacing.md, padding: Spacing.lg },
}));
