import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { EntryButtons } from '@/components/entries/EntryButtons';
import { NoteBody } from '@/components/notes/NoteSheet';
import { ErrorState, LoadingState, Screen, TopBar } from '@/components/ui';
import { Spacing, cardSurface } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useNote } from '@/features/notes/use-notes';
import { makeStyles } from '@/hooks/use-theme';

/** One note on its own page, opened from the chat. */
export default function NoteScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const circleId = useActiveCircle().circle?.id ?? '';
  const note = useNote(circleId, id);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/notes'));

  let body;
  if (note.data) {
    const { data } = note;
    body = (
      <>
        <View style={styles.card}>
          <NoteBody circleId={circleId} note={data} />
        </View>
        <EntryButtons entry={{ kind: 'NOTE', record: data }} onRemoved={goBack} />
      </>
    );
  } else if (note.isError) {
    body = <ErrorState message={t(getErrorMessageKey(note.error))} onRetry={() => note.refetch()} retrying={note.isFetching} />;
  } else {
    body = <LoadingState />;
  }
  return (
    <Screen header={<TopBar title={t('chat.share.kinds.NOTE')} onBack={goBack} />}>
      {body}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { ...cardSurface(colors), gap: Spacing.md, padding: Spacing.lg },
}));
