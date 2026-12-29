import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, TextInput, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { TASK_CATEGORIES, TASK_PRIORITIES, type TaskDetail, type TaskPriority, type TaskTab } from '@/api/tasks.api';
import type { TaskCategory } from '@/api/today.api';
import { useEntryMenu } from '@/components/entries/EntryMenu';
import { useTabBarSpace } from '@/components/navigation/TabBar';
import { TabScreen } from '@/components/navigation/TabScreen';
import { TaskCard } from '@/components/tasks/TaskCard';
import { AppText, BottomSheet, Button, Chip, EmptyState, ErrorState, Icon, LoadingState, ShowMore, Toast } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Fonts, Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { nextOfEachRepeat, TASK_ICONS, TASK_SLOTS } from '@/features/tasks/labels';
import { useMembers, useSetTaskStatus, useTaskList } from '@/features/tasks/use-tasks';
import { useShowMore } from '@/hooks/use-show-more';
import { useSessionStore } from '@/store/session-store';
import { dayLabel } from '@/utils/date-labels';
import { clockToMinutes, localDateString } from '@/utils/time';

const TABS: TaskTab[] = ['today', 'upcoming', 'completed'];
type FilterKind = 'person' | 'type' | 'priority';
type Group = { key: string; title: string; tasks: TaskDetail[] };

const byTime = (a: TaskDetail, b: TaskDetail) =>
  (clockToMinutes(a.exactTime) ?? 24 * 60) - (clockToMinutes(b.exactTime) ?? 24 * 60);

/** Tasks tab: Today / Upcoming / Done, search + filters, grouped by time (kit screen 4). */
export default function TasksTab() {
  const colors = useColors();
  const styles = useStyles();
  const bar = useTabBarSpace();
  const { t } = useTranslation();
  const me = useSessionStore((s) => s.user);
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const today = localDateString();

  const [tab, setTab] = useState<TaskTab>('today');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [person, setPerson] = useState<string | undefined>();
  const [category, setCategory] = useState<TaskCategory | undefined>();
  const [priority, setPriority] = useState<TaskPriority | undefined>();
  const [sheet, setSheet] = useState<FilterKind | null>(null);
  const [toast, setToast] = useState<{ message: string; undoId?: string } | null>(null);
  const { hold, entryMenu } = useEntryMenu(bar + Spacing.md);
  const closeToast = useCallback(() => setToast(null), []);

  // Search after the user stops typing (saves data on slow networks).
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), 400);
    return () => clearTimeout(timer);
  }, [searchText]);

  const list = useTaskList(circleId, {
    tab,
    date: tab === 'today' ? today : undefined,
    search,
    assignedTo: person,
    category,
    priority,
  });
  const members = useMembers(circleId);
  const status = useSetTaskStatus(circleId);
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});

  const isDone = (task: TaskDetail) => optimistic[task.id] ?? task.status === 'COMPLETED';

  const setDone = (task: TaskDetail, done: boolean, withUndo: boolean) => {
    setOptimistic((o) => ({ ...o, [task.id]: done }));
    status.mutate(
      { id: task.id, title: task.title, status: done ? 'COMPLETED' : 'PENDING' },
      {
        onError: (error) => {
          setOptimistic((o) => ({ ...o, [task.id]: !done }));
          setToast({ message: t(getErrorMessageKey(error)) });
        },
        onSettled: () =>
          setOptimistic((o) => {
            const next = { ...o };
            delete next[task.id];
            return next;
          }),
      },
    );
    if (withUndo) setToast({ message: t('tasks.doneToast', { title: task.title }), undoId: task.id });
  };

  const groups: Group[] = useMemo(() => {
    const tasks = (list.data ?? []).filter((x) => x.status !== 'CANCELLED');
    if (tab === 'today') {
      return TASK_SLOTS.map((slot) => ({
        key: slot,
        title: t(`tasks.groups.${slot}`),
        tasks: tasks.filter((x) => (x.timeSlot ?? 'anytime') === slot).sort(byTime),
      })).filter((g) => g.tasks.length);
    }
    const map = new Map<string, TaskDetail[]>();
    const rows =
      tab === 'upcoming'
        ? nextOfEachRepeat(tasks.filter((x) => x.dueDate > today))
        : [...tasks].sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
    for (const task of rows) {
      const key = tab === 'upcoming' || !task.completedAt ? task.dueDate : localDateString(new Date(task.completedAt));
      map.set(key, [...(map.get(key) ?? []), task]);
    }
    return [...map.entries()].map(([key, items]) => ({
      key,
      title: dayLabel(t, key),
      tasks: tab === 'upcoming' ? items.sort(byTime) : items,
    }));
  }, [list.data, tab, today, t]);

  // Draw 20 cards at first (Show more adds 20), keeping group headers with their cards.
  const totalTasks = groups.reduce((n, g) => n + g.tasks.length, 0);
  const page = useShowMore(totalTasks, [tab, person, category, priority, search].join('|'));
  const visibleGroups: Group[] = [];
  let left = page.count;
  for (const g of groups) {
    if (left <= 0) break;
    visibleGroups.push(g.tasks.length > left ? { ...g, tasks: g.tasks.slice(0, left) } : g);
    left -= g.tasks.length;
  }

  const filtersOn = !!(person || category || priority || search);
  const memberName = (id?: string) =>
    id === 'unassigned' ? t('today.tasks.anyone') : members.data?.find((m) => m.user?.id === id)?.user?.name?.split(' ')[0];

  let body;
  if (list.isPending) {
    body = <LoadingState />;
  } else if (list.isError && !list.data) {
    body = <ErrorState message={t(getErrorMessageKey(list.error))} onRetry={() => list.refetch()} retrying={list.isFetching} />;
  } else if (!groups.length) {
    body = filtersOn ? (
      <EmptyState icon="search" title={t('tasks.empty.filteredTitle')} message={t('tasks.empty.filteredMessage')} />
    ) : (
      <>
        <EmptyState icon={tab === 'completed' ? 'doneAll' : 'tasks'} title={t(`tasks.empty.${tab}Title`)} message={t(`tasks.empty.${tab}Message`)} />
        {can.addTask && tab !== 'completed' ? (
          <Button title={t('tasks.add')} icon="add" variant="secondary" onPress={() => router.push('/task/add')} />
        ) : null}
      </>
    );
  } else {
    body = visibleGroups.map((g) => (
      <View key={g.key} style={styles.group}>
        <AppText variant="labelMd" color="textSecondary" accessibilityRole="header">
          {g.title}
        </AppText>
        {g.tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            done={isDone(task)}
            canComplete={can.completeTask}
            busy={status.isPending && status.variables?.id === task.id && !(task.id in optimistic)}
            onOpen={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}
            onHold={() => hold({ kind: 'TASK', record: task })}
            onDone={() => setDone(task, true, true)}
            onReopen={() => setDone(task, false, false)}
          />
        ))}
      </View>
    ));
    body = (
      <>
        {body}
        <ShowMore remaining={page.remaining} onPress={page.more} />
      </>
    );
  }

  return (
    <TabScreen
      refreshing={list.isRefetching && !list.isPlaceholderData}
      onRefresh={() => void list.refetch()}
      gap={Spacing.md}
      overlay={
        <>
          <Toast
            visible={!!toast}
            message={toast?.message ?? ''}
            icon={toast?.undoId ? 'check' : 'info'}
            okLabel={t('common.ok')}
            actionLabel={toast?.undoId ? t('common.undo') : undefined}
            onAction={
              toast?.undoId
                ? () => {
                    const task = list.data?.find((x) => x.id === toast.undoId);
                    if (task) setDone(task, false, false);
                    setToast(null);
                  }
                : undefined
            }
            duration={toast?.undoId ? 5000 : 4000}
            onClose={closeToast}
            bottom={bar + Spacing.md}
          />
          {entryMenu}
          <FilterSheet
            kind={sheet}
            onClose={() => setSheet(null)}
            members={(members.data ?? []).map((m) => ({ id: m.user!.id, name: m.user!.id === me?.id ? t('tasks.me') : (m.user!.name ?? '') }))}
            person={person}
            category={category}
            priority={priority}
            onPerson={setPerson}
            onCategory={setCategory}
            onPriority={setPriority}
          />
        </>
      }>
      <View style={styles.titleRow}>
        <AppText variant="title" accessibilityRole="header" style={styles.flex}>
          {t('tasks.title')}
        </AppText>
        {can.addTask ? (
          <Pressable onPress={() => router.push('/task/add')} accessibilityRole="button" style={styles.addButton}>
            <Icon name="add" size={18} color="onPrimary" />
            <AppText variant="labelMd" color="onPrimary">
              {t('tasks.add')}
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {/* Today / Upcoming / Done */}
      <View style={styles.segment} accessibilityRole="tablist">
        {TABS.map((key) => {
          const selected = key === tab;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[styles.segmentItem, selected && styles.segmentOn]}>
              <AppText variant="labelMd" color={selected ? 'onPrimary' : 'textSecondary'}>
                {t(`tasks.tabs.${key}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {/* Search + filters */}
      <View style={styles.searchBox}>
        <Icon name="search" size={22} color="textSecondary" />
        <TextInput
          value={searchText}
          onChangeText={setSearchText}
          placeholder={t('tasks.search')}
          placeholderTextColor={colors.textSecondary}
          style={styles.searchInput}
          returnKeyType="search"
          accessibilityLabel={t('tasks.search')}
        />
        {searchText ? (
          <Pressable onPress={() => setSearchText('')} accessibilityRole="button" accessibilityLabel={t('common.clear')} hitSlop={8}>
            <Icon name="close" size={20} color="textSecondary" />
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal style={{ flexGrow: 0 }} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        <FilterChip label={memberName(person) ?? t('tasks.filters.person')} on={!!person} onPress={() => setSheet('person')} />
        <FilterChip label={category ? t(`tasks.categories.${category}`) : t('tasks.filters.type')} on={!!category} onPress={() => setSheet('type')} />
        <FilterChip label={priority ? t(`tasks.priorities.${priority}`) : t('tasks.filters.priority')} on={!!priority} onPress={() => setSheet('priority')} />
      </ScrollView>

      {body}
    </TabScreen>
  );
}

function FilterChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      hitSlop={6}
      style={[styles.filterChip, on && styles.filterChipOn]}>
      <AppText variant="labelSm" color={on ? 'onPrimarySoft' : 'text'}>
        {label} ▾
      </AppText>
    </Pressable>
  );
}

function FilterSheet({
  kind,
  onClose,
  members,
  person,
  category,
  priority,
  onPerson,
  onCategory,
  onPriority,
}: {
  kind: FilterKind | null;
  onClose: () => void;
  members: { id: string; name: string }[];
  person?: string;
  category?: TaskCategory;
  priority?: TaskPriority;
  onPerson: (v?: string) => void;
  onCategory: (v?: TaskCategory) => void;
  onPriority: (v?: TaskPriority) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const pick = <T,>(set: (v?: T) => void, value?: T) => {
    set(value);
    onClose();
  };

  return (
    <BottomSheet visible={!!kind} title={kind ? t(`tasks.filters.${kind === 'type' ? 'type' : kind}Title`) : ''} onClose={onClose}>
      <View style={styles.sheetChips}>
        {kind === 'person' ? (
          <>
            <Chip label={t('tasks.filters.all')} selected={!person} onPress={() => pick(onPerson)} />
            <Chip label={t('today.tasks.anyone')} icon="group" selected={person === 'unassigned'} onPress={() => pick(onPerson, 'unassigned')} />
            {members.map((m) => (
              <Chip key={m.id} label={m.name} icon="person" selected={person === m.id} onPress={() => pick(onPerson, m.id)} />
            ))}
          </>
        ) : null}
        {kind === 'type' ? (
          <>
            <Chip label={t('tasks.filters.all')} selected={!category} onPress={() => pick(onCategory)} />
            {TASK_CATEGORIES.map((c) => (
              <Chip key={c} label={t(`tasks.categories.${c}`)} icon={TASK_ICONS[c]} selected={category === c} onPress={() => pick(onCategory, c)} />
            ))}
          </>
        ) : null}
        {kind === 'priority' ? (
          <>
            <Chip label={t('tasks.filters.all')} selected={!priority} onPress={() => pick(onPriority)} />
            {TASK_PRIORITIES.map((p) => (
              <Chip key={p} label={t(`tasks.priorities.${p}`)} selected={priority === p} onPress={() => pick(onPriority, p)} />
            ))}
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  addButton: {
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: colors.primary,
  },
  segment: {
    flexDirection: 'row',
    gap: Spacing.xs,
    padding: Spacing.xs,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radius.md,
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
  },
  segmentOn: {
    backgroundColor: colors.primary,
  },
  searchBox: {
    ...cardSurface(colors),
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  searchInput: {
    flex: 1,
    minHeight: TouchTarget.min,
    fontSize: 16,
    color: colors.text,
    fontFamily: Fonts.regular,
  },
  filters: {
    gap: Spacing.xs,
    paddingBottom: Spacing.xs,
  },
  filterChip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipOn: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
  },
  group: {
    gap: Spacing.sm,
  },
  sheetChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
}));
