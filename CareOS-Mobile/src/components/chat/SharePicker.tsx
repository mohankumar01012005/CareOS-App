import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { SharedItem } from '@/api/chat.api';
import { getErrorMessageKey } from '@/api/errors';
import { BottomSheet, Button, EmptyState, ErrorState, LoadingState, ShowMore } from '@/components/ui';
import { shareMedicine, shareNote, shareTask, shareVisit, SHARED_ICONS, type PickKind } from '@/features/chat/shared';
import { useMedicationList } from '@/features/medicines/use-medicines';
import { useNotesFeed } from '@/features/notes/use-notes';
import { useTaskList } from '@/features/tasks/use-tasks';
import { useVisits } from '@/features/visits/use-visits';
import { splitVisits } from '@/features/visits/visits';
import { useShowMore } from '@/hooks/use-show-more';
import { localDateString } from '@/utils/time';

import { SharedCard } from './SharedCard';

type Choosing = { chosen: SharedItem | null; onChoose: (item: SharedItem) => void };
type Query = { data?: unknown; isError: boolean; error: unknown; isFetching: boolean; refetch: () => unknown };

/** From the + in a chat: choose one medicine, task, note or doctor visit. Nothing is sent before "Send". */
export function SharePicker({ kind, circleId, to, onSend, onClose }: { kind: PickKind | null; circleId: string; to: string; onSend: (item: SharedItem) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<SharedItem | null>(null);
  const List = kind && LISTS[kind];
  const close = () => {
    setChosen(null);
    onClose();
  };
  const send = () => {
    if (chosen) onSend(chosen);
    close();
  };
  return (
    <BottomSheet
      visible={!!kind}
      title={kind ? t(`chat.share.choose.${kind}`) : ''}
      onClose={close}
      footer={<Button title={t('chat.files.sendTo', { name: to })} icon="send" disabled={!chosen} onPress={send} />}>
      {List ? <List circleId={circleId} chosen={chosen} onChoose={setChosen} /> : null}
    </BottomSheet>
  );
}

type ListProps = Choosing & { circleId: string };

const LISTS: Record<PickKind, (props: ListProps) => React.JSX.Element> = { MEDICINE: Medicines, TASK: Tasks, NOTE: Notes, VISIT: Visits };

function Medicines({ circleId, ...choosing }: ListProps) {
  const query = useMedicationList(circleId);
  return <Items kind="MEDICINE" query={query} items={query.data?.map(shareMedicine)} {...choosing} />;
}

function Tasks({ circleId, ...choosing }: ListProps) {
  const today = useTaskList(circleId, { tab: 'today', date: localDateString() });
  const upcoming = useTaskList(circleId, { tab: 'upcoming' });
  // One list for both; a task that is in both shows once.
  const all = today.data && upcoming.data && [...new Map([...today.data, ...upcoming.data].map((task) => [task.id, task])).values()];
  return <Items kind="TASK" query={today.data ? upcoming : today} items={all?.map(shareTask)} {...choosing} />;
}

function Notes({ circleId, ...choosing }: ListProps) {
  const query = useNotesFeed(circleId);
  return <Items kind="NOTE" query={query} items={query.data?.notes.filter((n) => !n.waiting).map(shareNote)} {...choosing} />;
}

function Visits({ circleId, ...choosing }: ListProps) {
  const query = useVisits(circleId);
  const { coming, past } = splitVisits(query.data ?? []);
  return <Items kind="VISIT" query={query} items={query.data && [...coming, ...past].map(shareVisit)} {...choosing} />;
}

function Items({ kind, query, items, chosen, onChoose }: Choosing & { kind: PickKind; query: Query; items?: SharedItem[] }) {
  const { t } = useTranslation();
  const page = useShowMore(items?.length ?? 0, kind);
  if (!items) {
    return query.isError ? (
      <ErrorState message={t(getErrorMessageKey(query.error))} onRetry={() => void query.refetch()} retrying={query.isFetching} />
    ) : (
      <LoadingState />
    );
  }
  if (!items.length) return <EmptyState icon={SHARED_ICONS[kind]} title={t('chat.share.none')} />;
  return (
    <>
      {items.slice(0, page.count).map((item) => (
        <SharedCard key={item.id} shared={item} selected={chosen?.id === item.id} onPress={() => onChoose(item)} />
      ))}
      <ShowMore remaining={page.remaining} onPress={page.more} />
    </>
  );
}
