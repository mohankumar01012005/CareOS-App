import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import {
  AlertBanner,
  HandoverCard,
  LowStockChip,
  MedicinesCard,
  PatientSummary,
  QuickActions,
  type QuickAction,
  TasksCard,
} from '@/components/home/TodayCards';
import { DoctorHome } from '@/components/home/DoctorHome';
import { HelperHome } from '@/components/home/HelperHome';
import { AppTopBar } from '@/components/navigation/AppTopBar';
import { SosBanner } from '@/components/sos/SosParts';
import { TurnOnCard } from '@/components/notifications/TurnOnCard';
import { PatientPhotoSheet } from '@/components/circle/PatientPhoto';
import { AppText, Icon, Toast } from '@/components/ui';
import { useTabBarSpace } from '@/components/navigation/TabBar';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { SafeArea } from '@/components/ui/SafeArea';
import { VisitReminder } from '@/components/visits/VisitCard';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { lowStockMedicines, pendingDoses, useGiveDose, useToday } from '@/features/today/use-today';
import { timeAgo } from '@/utils/time';


/** An alert older than this is history, not something to act on now. */
const ALERT_FRESH_MS = 24 * 60 * 60 * 1000;

/** Home by role: helpers get "My duty today", doctors a patient summary, everyone else "Today". */
export default function HomeScreen() {
  const { role } = useActiveCircle();
  if (role === 'PAID_CARETAKER') return <HelperHome />;
  if (role === 'PAID_DOCTOR') return <DoctorHome />;
  return <CaretakerHome />;
}

/** Home "Today" for caretakers (kit screen 1). */
function CaretakerHome() {
  const colors = useColors();
  const styles = useStyles();
  const bar = useTabBarSpace();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const [toast, setToast] = useState<string | null>(null);
  const closeToast = useCallback(() => setToast(null), []);
  const [photoOpen, setPhotoOpen] = useState(false);

  // The tabs layout only renders this screen once a patient is chosen.
  const circleId = circle?.id ?? '';
  const today = useToday(circleId);
  const give = useGiveDose(circleId);

  // Re-render every minute so "Updated 2 min ago" and Due/Later stay correct.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  if (!circle) return null;

  const doses = pendingDoses(today.schedule.data);
  const lowStock = lowStockMedicines(today.medications.data)[0];
  const alert = today.alert.data;
  const showAlert = !!alert && now - new Date(alert.recordedAt).getTime() < ALERT_FRESH_MS;

  const actions: QuickAction[] = [
    can.recordDose && { key: 'med', icon: 'medicine', label: t('today.quick.giveMed'), tone: 'primary', onPress: () => router.navigate('/medicines') },
    can.addNote && { key: 'note', icon: 'editNote', label: t('today.quick.addNote'), tone: 'accent', onPress: () => router.navigate('/notes') },
    can.recordVitals && { key: 'vitals', icon: 'health', label: t('today.quick.vitals'), tone: 'primary', onPress: () => router.push('/health/record') },
    can.addTask && { key: 'task', icon: 'addTask', label: t('today.quick.addTask'), tone: 'primary', onPress: () => router.push('/task/add') },
  ].filter(Boolean) as QuickAction[];

  const updated = today.updatedAt > 0 ? timeAgo(today.updatedAt) : null;

  return (
    <SafeArea style={styles.safe} edges={['top', 'left', 'right']}>
      <AppTopBar />

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: bar + Spacing.xl }]}
        refreshControl={
          <PullRefresh
            refreshing={today.isRefetching}
            onRefresh={() => void today.refetchAll()}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }>
        <View style={styles.content}>
          <View style={styles.refreshHint}>
            <Icon name="arrowDown" size={16} color="textSecondary" />
            <AppText variant="small" color="textSecondary">
              {t('today.pullToRefresh')}
              {updated ? ` • ${t('today.updated', { ago: t(`today.ago.${updated.unit}`, { count: updated.value }) })}` : ''}
            </AppText>
          </View>

          <PatientSummary circle={circle} onChangePhoto={can.changePatientPhoto ? () => setPhotoOpen(true) : undefined} />

          <SosBanner circleId={circleId} />
          <TurnOnCard />

          {showAlert && alert ? <AlertBanner alert={alert} onPress={() => router.push('/health/alerts')} /> : null}

          {lowStock ? (
            <LowStockChip
              name={lowStock.medication.name}
              daysLeft={lowStock.daysLeft}
              onPress={() => router.push('/medicine/shopping')}
            />
          ) : null}

          <VisitReminder circleId={circleId} />

          <QuickActions title={t('today.quick.title')} actions={actions} />

          <MedicinesCard
            schedule={today.schedule.data}
            next={doses[0]}
            loading={today.schedule.isPending}
            error={today.schedule.isError}
            canGive={can.recordDose}
            giving={give.isPending}
            onGive={(dose) =>
              give.mutate(dose, {
                onSuccess: ({ queued }) => setToast(t(queued ? 'outbox.doseSaved' : 'today.meds.givenToast', { name: dose.name })),
                onError: (error) => setToast(t(getErrorMessageKey(error))),
              })
            }
            onOpen={() => router.navigate('/medicines')}
          />

          <TasksCard
            tasks={today.tasks.data}
            loading={today.tasks.isPending}
            error={today.tasks.isError}
            onSeeAll={() => router.navigate('/tasks')}
          />

          {today.handover.data ? (
            <HandoverCard note={today.handover.data} onPress={() => router.navigate('/notes')} />
          ) : null}
        </View>
      </ScrollView>

      {can.changePatientPhoto ? (
        <PatientPhotoSheet circle={circle} visible={photoOpen} onClose={() => setPhotoOpen(false)} onSaved={setToast} />
      ) : null}
      <Toast visible={!!toast} message={toast ?? ''} okLabel={t('common.ok')} onClose={closeToast} bottom={bar + Spacing.md} />
    </SafeArea>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flexGrow: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.lg,
  },
  refreshHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
}));
