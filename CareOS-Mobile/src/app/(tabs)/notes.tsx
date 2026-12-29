import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { isSeenBy, type Note, type NoteCategory, type NoteUrgency } from '@/api/notes.api';
import { useShareInChat } from '@/components/chat/ShareInChat';
import { useEntryMenu } from '@/components/entries/EntryMenu';
import { useTabBarSpace } from '@/components/navigation/TabBar';
import { TabScreen } from '@/components/navigation/TabScreen';
import { HandoverPinned, NoteCard } from '@/components/notes/NoteCard';
import { NoteSheet } from '@/components/notes/NoteSheet';
import { AppText, Button, EmptyState, ErrorState, Icon, LoadingState, ShowMore, Toast, useConfirm } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { shareNote } from '@/features/chat/shared';
import { useActiveCircle } from '@/features/circles/use-circles';
import { formatReading } from '@/features/health/labels';
import { useRecentVitals } from '@/features/health/use-health';
import { useAcknowledgeNote, useDeleteNote, useNoteSummary, useNotesFeed, usePinNote } from '@/features/notes/use-notes';
import { useToday } from '@/features/today/use-today';
import { useShowMore } from '@/hooks/use-show-more';
import { useSessionStore } from '@/store/session-store';
import { localDateString } from '@/utils/time';

type Filter = 'all' | 'urgent' | 'handover';
const FILTERS: Filter[] = ['all', 'urgent', 'handover'];
const FILTER_QUERY: Record<Filter, { category?: NoteCategory; urgency?: NoteUrgency }> = {
  all: {},
  urgent: { urgency: 'URGENT' },
  handover: { category: 'HANDOVER' },
};

/** Duty notes: today's summary, latest handover with "Seen ✓", and the notes feed (kit screen 6). */
export default function NotesTab() {
  const styles = useStyles();
  const bar = useTabBarSpace();
  const { t } = useTranslation();
  const me = useSessionStore((s) => s.user);
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const today = localDateString();

  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<Note | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const closeToast = useCallback(() => setToast(null), []);

  const feed = useNotesFeed(circleId, FILTER_QUERY[filter]);
  const summary = useNoteSummary(circleId, today);
  const { handover } = useToday(circleId);
  const bp = useRecentVitals(circleId, 'BLOOD_PRESSURE');
  const ack = useAcknowledgeNote(circleId);
  const pin = usePinNote(circleId);
  const remove = useDeleteNote(circleId);

  const pinned = filter === 'all' ? handover.data : null;
  const notes = (feed.data?.notes ?? []).filter((n) => n.id !== pinned?.id);
  // Pinned notes first, then newest.
  notes.sort((a, b) => Number(!!b.isPinned) - Number(!!a.isPinned));

  const s = summary.data?.summary;
  const latestBp = bp.data?.[0]
    ? formatReading('BLOOD_PRESSURE', bp.data[0].measurements)
    : s?.latestVitals?.bpSystolic && s.latestVitals.bpDiastolic
      ? `${s.latestVitals.bpSystolic}/${s.latestVitals.bpDiastolic}`
      : '--';
  const bpHigh = bp.data?.[0]?.isAbnormal ?? false;

  const { ask, confirmDialog } = useConfirm();
  const { share, shareSheet } = useShareInChat();
  const { hold, entryMenu } = useEntryMenu(bar + Spacing.md + 64);
  const refreshAll = () => Promise.all([feed.refetch(), summary.refetch(), handover.refetch(), bp.refetch()]);
  const onError = (error: unknown) => setToast(t(getErrorMessageKey(error)));

  /** Edit or delete: the writer, or a caretaker. */
  const canChange = (n: Note) => can.deleteAnyNote || (n.author?.id ?? n.author?._id) === me?.id;

  const confirmDelete = (n: Note) => {
    const onConfirm = () =>
      remove.mutate(n.id, {
        onSuccess: () => {
          setOpen(null);
          setToast(t('notes.deleted'));
        },
        onError,
      });
    ask({ icon: 'delete', title: t('notes.deleteTitle'), message: t('notes.deleteConfirm'), confirmLabel: t('notes.delete'), onConfirm });
  };

  const page = useShowMore(notes.length, filter);
  let body;
  if (feed.isPending) {
    body = <LoadingState />;
  } else if (feed.isError && !feed.data) {
    body = <ErrorState message={t(getErrorMessageKey(feed.error))} onRetry={() => feed.refetch()} retrying={feed.isFetching} />;
  } else if (!notes.length && !pinned) {
    body = (
      <>
        <EmptyState icon="notes" title={t(`notes.empty.${filter}Title`)} message={t(`notes.empty.${filter}Message`)} />
        {can.addNote && filter === 'all' ? (
          <Button title={t('notes.add')} icon="editNote" variant="secondary" onPress={() => router.push('/note/add')} />
        ) : null}
      </>
    );
  } else {
    body = (
      <>
        {notes.slice(0, page.count).map((n) => (
          <NoteCard key={n.id} note={n} onPress={() => setOpen(n)} onHold={n.waiting ? undefined : () => hold({ kind: 'NOTE', record: n })} />
        ))}
        <ShowMore remaining={page.remaining} onPress={page.more} />
      </>
    );
  }

  return (
    <TabScreen
      refreshing={feed.isRefetching && !feed.isPlaceholderData}
      onRefresh={() => void refreshAll()}
      gap={Spacing.md}
      overlay={
        <>
          {can.addNote ? (
            <Pressable
              onPress={() => router.push('/note/add')}
              accessibilityRole="button"
              accessibilityLabel={t('notes.add')}
              style={({ pressed }) => [styles.fab, { bottom: bar + Spacing.md }, pressed && styles.fabPressed]}>
              <Icon name="editNote" size={22} color="onPrimary" />
              <AppText variant="label" color="onPrimary">
                {t('notes.add')}
              </AppText>
            </Pressable>
          ) : null}
          <Toast visible={!!toast} message={toast ?? ''} okLabel={t('common.ok')} onClose={closeToast} bottom={bar + Spacing.md + 64} />
          <NoteSheet
            circleId={circleId}
            note={open}
            onClose={() => setOpen(null)}
            canPin={can.pinNote && !open?.waiting}
            canChange={open ? canChange(open) && !open.waiting : false}
            onEdit={(n) => {
              setOpen(null);
              router.push({ pathname: '/note/add', params: { id: n.id } });
            }}
            pinBusy={pin.isPending}
            onPin={(n) =>
              pin.mutate(
                { id: n.id, pinned: !n.isPinned },
                {
                  onSuccess: () => {
                    setOpen(null);
                    setToast(t(n.isPinned ? 'notes.unpinnedToast' : 'notes.pinnedToast'));
                  },
                  onError,
                },
              )
            }
            onDelete={confirmDelete}
            onShare={(n) => {
              setOpen(null);
              share(shareNote(n));
            }}
            confirmDialog={confirmDialog}
          />
          {shareSheet}
          {entryMenu}
        </>
      }>
      <AppText variant="title" accessibilityRole="header">
        {t('notes.title')}
      </AppText>

      {/* Today at a glance */}
      <View style={styles.strip} accessibilityRole="summary">
        <Stat value={s ? String(s.totalNotesCount) : '–'} label={t('notes.summary.today')} />
        <Stat
          value={s ? String(s.urgentNotesCount) : '–'}
          label={t('notes.summary.urgent')}
          color={s?.urgentNotesCount ? 'danger' : 'text'}
          divider
        />
        <Stat
          value={latestBp}
          label={t('notes.summary.bp')}
          color={bpHigh ? 'danger' : 'text'}
          onPress={() => router.push({ pathname: '/health/trends', params: { type: 'BLOOD_PRESSURE' } })}
        />
      </View>

      {pinned ? (
        <HandoverPinned
          note={pinned}
          seen={isSeenBy(pinned, me?.id) || (pinned.author?.id ?? pinned.author?._id) === me?.id}
          seenCount={pinned.acknowledgedBy?.length ?? 0}
          canAcknowledge={can.acknowledgeNote}
          busy={ack.isPending}
          onSeen={() => ack.mutate(pinned.id, { onSuccess: () => setToast(t('notes.seenToast')), onError })}
          onPress={() => setOpen(pinned)}
          onHold={pinned.waiting ? undefined : () => hold({ kind: 'NOTE', record: pinned })}
        />
      ) : null}

      <ScrollView horizontal style={{ flexGrow: 0 }} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {FILTERS.map((f) => {
          const on = f === filter;
          return (
            <Pressable
              key={f}
              onPress={() => setFilter(f)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.filterChip, on && styles.filterOn]}>
              <AppText variant="labelMd" color={on ? 'onPrimary' : 'text'}>
                {t(`notes.filters.${f}`)}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      {body}
    </TabScreen>
  );
}

function Stat({
  value,
  label,
  color = 'text',
  divider,
  onPress,
}: {
  value: string;
  label: string;
  color?: 'text' | 'danger';
  divider?: boolean;
  onPress?: () => void;
}) {
  const styles = useStyles();
  const content = (
    <>
      <AppText variant="titleMd" color={color} align="center" style={styles.num}>
        {value}
      </AppText>
      <AppText variant="small" color="textSecondary" align="center">
        {label}
      </AppText>
    </>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.stat, divider && styles.statDivider]}>
      {content}
    </Pressable>
  ) : (
    <View style={[styles.stat, divider && styles.statDivider]}>{content}</View>
  );
}

const useStyles = makeStyles((colors) => ({
  strip: {
    ...cardSurface(colors),
    flexDirection: 'row',
    paddingVertical: Spacing.md,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TouchTarget.min,
    paddingHorizontal: Spacing.xs,
  },
  statDivider: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.border,
  },
  num: {
    fontVariant: ['tabular-nums'],
  },
  filters: {
    gap: Spacing.sm,
  },
  filterChip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  fab: {
    position: 'absolute',
    right: Spacing.lg,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
    backgroundColor: colors.primary,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  fabPressed: {
    backgroundColor: colors.primaryPressed,
  },
}));
