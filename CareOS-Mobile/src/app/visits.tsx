import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { useEntryMenu } from '@/components/entries/EntryMenu';
import { AppText, Button, EmptyState, ErrorState, LoadingState, Screen, ShowMore, TopBar } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { VisitCard } from '@/components/visits/VisitCard';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useVisits } from '@/features/visits/use-visits';
import { splitVisits } from '@/features/visits/visits';
import { useShowMore } from '@/hooks/use-show-more';
import { useColors } from '@/hooks/use-theme';

/** Doctor visits: what is coming, then what was. */
export default function VisitsScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const visits = useVisits(circle?.id ?? '');
  const { coming, past } = splitVisits(visits.data ?? []);
  const page = useShowMore(past.length, circle?.id ?? '');
  const { hold, entryMenu } = useEntryMenu(96);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/more'));

  return (
    <View style={{ flex: 1 }}>
      <Screen
        header={<TopBar title={t('visits.title')} onBack={goBack} />}
        refreshControl={<PullRefresh refreshing={visits.isRefetching} onRefresh={() => void visits.refetch()} colors={[colors.primary]} />}
        footer={can.planVisit ? <Button title={t('visits.plan')} icon="add" onPress={() => router.push('/visit/add')} /> : undefined}>
        {visits.isPending ? (
          <LoadingState />
        ) : !visits.data ? (
          <ErrorState message={t(getErrorMessageKey(visits.error))} onRetry={() => visits.refetch()} retrying={visits.isFetching} />
        ) : !visits.data.length ? (
          <EmptyState icon="doctor" title={t('visits.emptyTitle')} message={can.planVisit ? t('visits.emptyMessage') : undefined} />
        ) : (
          <>
            <AppText variant="titleMd">{t('visits.coming')}</AppText>
            {coming.length ? (
              coming.map((v) => <VisitCard key={v.id} visit={v} onHold={() => hold({ kind: 'VISIT', record: v })} />)
            ) : (
              <AppText color="textSecondary">{t('visits.noneComing')}</AppText>
            )}
            {past.length ? (
              <>
                <AppText variant="titleMd">{t('visits.past')}</AppText>
                {past.slice(0, page.count).map((v) => (
                  <VisitCard key={v.id} visit={v} onHold={() => hold({ kind: 'VISIT', record: v })} />
                ))}
                <ShowMore remaining={page.remaining} onPress={page.more} />
              </>
            ) : null}
          </>
        )}
      </Screen>
      {entryMenu}
    </View>
  );
}
