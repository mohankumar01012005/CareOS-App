import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { Note } from '@/api/notes.api';
import type { Medication } from '@/api/today.api';
import { useShareInChat } from '@/components/chat/ShareInChat';
import { useEntryMenu } from '@/components/entries/EntryMenu';
import { NoteCard } from '@/components/notes/NoteCard';
import { NoteSheet } from '@/components/notes/NoteSheet';
import { AppText, EmptyState, ErrorState, Icon, type IconName, Input, LoadingState, Pill, Screen, Toast, TopBar } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { shareNote } from '@/features/chat/shared';
import { useActiveCircle } from '@/features/circles/use-circles';
import { CATEGORY_ICONS } from '@/features/documents/labels';
import { useOpenDocument } from '@/features/documents/use-documents';
import { useMedicationList } from '@/features/medicines/use-medicines';
import { MAX_SEARCH, searchText, useSearch } from '@/features/search/use-search';
import { useDebounced } from '@/hooks/use-debounced';
import { makeStyles } from '@/hooks/use-theme';
import { fullDate } from '@/utils/date-labels';

/** One place to search the patient's medicines, notes and documents. */
export default function SearchScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const [typed, setTyped] = useState('');
  const [note, setNote] = useState<Note | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const { share, shareSheet } = useShareInChat();
  const { hold, entryMenu } = useEntryMenu();
  const medicines = useMedicationList(circleId).data;
  const q = searchText(useDebounced(typed));
  const search = useSearch(circleId, q);
  const openDocument = useOpenDocument(circleId);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  const openDoc = (id: string) =>
    openDocument.mutate(id, {
      onSuccess: (link) => WebBrowser.openBrowserAsync(link.downloadUrl).catch(() => setToast(t('docs.openFailed'))),
      onError: (e) => setToast(t(getErrorMessageKey(e))),
    });

  const found = search.data;
  let body;
  if (!q) {
    body = <EmptyState icon="search" title={t('search.startTitle')} message={t('search.startMessage')} />;
  } else if (search.isError) {
    body = <ErrorState message={t(getErrorMessageKey(search.error))} onRetry={() => search.refetch()} retrying={search.isFetching} />;
  } else if (!found) {
    body = <LoadingState message={t('search.searching')} />;
  } else if (!found.medications.length && !found.notes.length && !found.documents.length) {
    body = <EmptyState icon="search" title={t('search.noneTitle')} message={t('search.noneMessage')} />;
  } else {
    body = (
      <>
        {found.medications.length ? <Heading icon="medicine" title={t('search.medicines')} count={found.medications.length} /> : null}
        {found.medications.map((m) => (
          <ResultRow
            key={m.id}
            icon="medicine"
            title={[m.name, m.dosage].filter(Boolean).join(' ')}
            detail={m.prescribedBy?.doctorName}
            stopped={m.status === 'ACTIVE' ? undefined : t('search.stopped')}
            onPress={() => router.push({ pathname: '/medicine/[id]', params: { id: m.id } })}
            // With its times when it is in use; the search result has only the name.
            onHold={() => hold({ kind: 'MEDICINE', record: medicines?.find((x) => (x.id ?? x._id) === m.id) ?? (m as Medication) })}
          />
        ))}
        {found.documents.length ? <Heading icon="folder" title={t('search.documents')} count={found.documents.length} /> : null}
        {found.documents.map((d) => (
          <ResultRow
            key={d.id}
            icon={CATEGORY_ICONS[d.category] ?? 'folder'}
            title={d.title}
            detail={[t(`docs.category.${d.category}`), d.issuedDate ? fullDate(t, d.issuedDate) : null].filter(Boolean).join(' • ')}
            busy={openDocument.isPending}
            opensOutside
            onPress={() => openDoc(d.id)}
            // Its page shows everything that can be done with it.
            onHold={() => router.push({ pathname: '/documents/[id]', params: { id: d.id } })}
          />
        ))}
        {found.notes.length ? <Heading icon="notes" title={t('search.notes')} count={found.notes.length} /> : null}
        {found.notes.map((n) => (
          <NoteCard key={n.id} note={n} onPress={() => setNote(n)} onHold={() => hold({ kind: 'NOTE', record: n })} />
        ))}
      </>
    );
  }

  return (
    <View style={styles.flex}>
      <Screen header={<TopBar title={t('search.title')} onBack={goBack} />}>
        <Input
          label={t('search.label')}
          placeholder={t('search.placeholder')}
          value={typed}
          onChangeText={setTyped}
          autoFocus
          autoCorrect={false}
          maxLength={MAX_SEARCH}
          returnKeyType="search"
          trailing={
            typed ? (
              <Pressable onPress={() => setTyped('')} accessibilityRole="button" accessibilityLabel={t('search.clear')} style={styles.clear}>
                <Icon name="close" size={22} color="textSecondary" />
              </Pressable>
            ) : null
          }
        />
        {body}
      </Screen>
      <NoteSheet
        circleId={circleId}
        note={note}
        onClose={() => setNote(null)}
        onShare={(n) => {
          setNote(null);
          share(shareNote(n));
        }}
      />
      {shareSheet}
      {entryMenu}
      <Toast message={toast ?? ''} visible={!!toast} onClose={() => setToast(null)} okLabel={t('common.ok')} />
    </View>
  );
}

function Heading({ icon, title, count }: { icon: IconName; title: string; count: number }) {
  const styles = useStyles();
  return (
    <View style={styles.heading} accessible accessibilityRole="header">
      <Icon name={icon} size={22} color="primary" />
      <AppText variant="titleMd">{`${title} (${count})`}</AppText>
    </View>
  );
}

function ResultRow({
  icon,
  title,
  detail,
  stopped,
  busy,
  opensOutside,
  onPress,
  onHold,
}: {
  icon: IconName;
  title: string;
  detail?: string | null;
  stopped?: string;
  busy?: boolean;
  opensOutside?: boolean;
  onPress: () => void;
  onHold: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <Pressable onPress={onPress} onLongPress={onHold} quiet accessibilityHint={t('chat.hold')} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowIcon}>
        <Icon name={icon} size={24} color="onPrimarySoft" />
      </View>
      <View style={styles.flex}>
        <AppText variant="label">{title}</AppText>
        {detail ? (
          <AppText variant="small" color="textSecondary">
            {detail}
          </AppText>
        ) : null}
        {stopped ? <Pill tone="muted" icon="cancel" label={stopped} /> : null}
      </View>
      <Icon name={opensOutside ? 'openInNew' : 'chevronRight'} size={22} color="textSecondary" />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  clear: { width: TouchTarget.min, height: TouchTarget.min, alignItems: 'center', justifyContent: 'center' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.sm },
  row: {
    ...cardSurface(colors),
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
  },
  pressed: { backgroundColor: colors.surfaceMuted },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
}));
