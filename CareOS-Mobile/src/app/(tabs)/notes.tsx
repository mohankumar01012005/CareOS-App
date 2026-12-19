import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { isSeenBy, type Note, type NoteCategory, type NoteUrgency } from '@/api/notes.api';
import { TabScreen } from '@/components/navigation/TabScreen';
import { EditedLine, HandoverPinned, NoteCard } from '@/components/notes/NoteCard';
import { AppText, BottomSheet, Button, EmptyState, ErrorState, Icon, LoadingState, Pill, ShowMore, Toast } from '@/components/ui';
import { Colors, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { formatReading } from '@/features/health/labels';
import { useRecentVitals } from '@/features/health/use-health';
import { CATEGORY_ICONS, URGENCY_STYLE, dietMoodLabels, isAutoText, vitalsLine } from '@/features/notes/labels';
import { useAcknowledgeNote, useDeleteNote, useNoteSummary, useNotesFeed, usePinNote } from '@/features/notes/use-notes';
import { useToday } from '@/features/today/use-today';
import { useShowMore } from '@/hooks/use-show-more';
import { useSessionStore } from '@/store/session-store';
import { dayTime } from '@/utils/date-labels';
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
  const { t } = useTranslation();
  const me = useSessionStore((s) => s.user);
  const { circle, can, role } = useActiveCircle();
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

  const refreshAll = () => Promise.all([feed.refetch(), summary.refetch(), handover.refetch(), bp.refetch()]);
  const onError = (error: unknown) => setToast(t(getErrorMessageKey(error)));

  /** Edit or delete: the writer, or a caretaker. */
  const canChange = (n: Note) => can.deleteAnyNote || (n.author?.id ?? n.author?._id) === me?.id;

  const confirmDelete = (n: Note) => {
    const go = () =>
      remove.mutate(n.id, {
        onSuccess: () => {
          setOpen(null);
          setToast(t('notes.deleted'));
        },
        onError,
      });
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(t('notes.deleteConfirm'))) go();
      return;
    }
    Alert.alert(t('notes.deleteTitle'), t('notes.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('notes.delete'), style: 'destructive', onPress: go },
    ]);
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
          <NoteCard key={n.id} note={n} onPress={() => setOpen(n)} />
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
              style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}>
              <Icon name="editNote" size={22} color="onPrimary" />
              <AppText variant="label" color="onPrimary">
                {t('notes.add')}
              </AppText>
            </Pressable>
          ) : null}
          <Toast visible={!!toast} message={toast ?? ''} okLabel={t('common.ok')} onClose={closeToast} bottom={Spacing.lg + 64} />
          <NoteSheet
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
          />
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
          canAcknowledge={role !== 'CARE_RECEIVER'}
          busy={ack.isPending}
          onSeen={() => ack.mutate(pinned.id, { onSuccess: () => setToast(t('notes.seenToast')), onError })}
          onPress={() => setOpen(pinned)}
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

/** Full note with Edit / Pin / Delete (only for people allowed to). */
function NoteSheet({
  note,
  onClose,
  canPin,
  canChange,
  pinBusy,
  onEdit,
  onPin,
  onDelete,
}: {
  note: Note | null;
  onClose: () => void;
  canPin: boolean;
  canChange: boolean;
  pinBusy: boolean;
  onEdit: (n: Note) => void;
  onPin: (n: Note) => void;
  onDelete: (n: Note) => void;
}) {
  const { t } = useTranslation();
  if (!note) return <BottomSheet visible={false} title="" onClose={onClose}>{null}</BottomSheet>;
  const urgency = URGENCY_STYLE[note.urgency] ?? URGENCY_STYLE.NORMAL;
  const chips = dietMoodLabels(t, note);
  const vitals = vitalsLine(t, note.vitalsSnapshot);
  return (
    <BottomSheet visible title={t(`notes.categories.${note.category}`)} onClose={onClose}>
      <View style={styles.sheet}>
        <View style={styles.pills}>
          <Pill tone={urgency.tone} icon={urgency.icon} label={t(`notes.urgency.${note.urgency}`)} />
          <Pill tone="muted" icon={CATEGORY_ICONS[note.category]} label={t(`notes.categories.${note.category}`)} />
          {note.shift && note.shift !== 'none' ? <Pill tone="muted" label={t(`slots.${note.shift}`)} /> : null}
        </View>
        {isAutoText(note.content, chips) ? null : <AppText>{note.content}</AppText>}
        {chips.length ? (
          <View style={styles.pills}>
            {chips.map((c) => (
              <Pill key={c} tone="muted" label={c} />
            ))}
          </View>
        ) : null}
        {vitals ? (
          <AppText variant="small" color="textSecondary">
            {vitals}
          </AppText>
        ) : null}
        <AppText variant="small" color="textSecondary">
          {t('notes.byWhen', { name: note.author?.name ?? '', when: dayTime(t, note.createdAt) })}
        </AppText>
        <EditedLine note={note} />
        {canChange ? <Button title={t('notes.edit')} icon="edit" variant="secondary" onPress={() => onEdit(note)} /> : null}
        {canPin ? (
          <Button
            title={t(note.isPinned ? 'notes.unpin' : 'notes.pin')}
            icon="pin"
            variant="secondary"
            loading={pinBusy}
            onPress={() => onPin(note)}
          />
        ) : null}
        {canChange ? <Button title={t('notes.delete')} icon="delete" variant="dangerSoft" onPress={() => onDelete(note)} /> : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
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
    borderColor: Colors.border,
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
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterOn: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  fab: {
    position: 'absolute',
    right: Spacing.lg,
    bottom: Spacing.lg,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  fabPressed: {
    backgroundColor: Colors.primaryPressed,
  },
  sheet: {
    gap: Spacing.md,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
});
