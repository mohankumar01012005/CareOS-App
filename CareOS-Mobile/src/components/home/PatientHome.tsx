import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { CallFamilyCard } from '@/components/home/CallFamilyCard';
import { DosesCard, MyTasksCard } from '@/components/home/DutyCards';
import { HospitalCard } from '@/components/home/HospitalCard';
import { useSimpleModeSwitch } from '@/components/home/SimpleModeSwitch';
import { LowStockChip, PatientSummary, QuickActions, type QuickAction } from '@/components/home/TodayCards';
import { AppTopBar } from '@/components/navigation/AppTopBar';
import { useTabBarSpace } from '@/components/navigation/TabBar';
import { RoutineCard } from '@/components/routine/RoutineButtons';
import { CheckInCard } from '@/components/checkin/CheckInCard';
import { TurnOnCard } from '@/components/notifications/TurnOnCard';
import { SosBanner, SosButton } from '@/components/sos/SosParts';
import { AppText, Button, Toast } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { SafeArea } from '@/components/ui/SafeArea';
import { VisitReminder } from '@/components/visits/VisitCard';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useSosContacts } from '@/features/sos/use-sos';
import { lowStockMedicines, useToday } from '@/features/today/use-today';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';

/**
 * Home on the patient's own phone: SOS, my medicines, what I need at the hospital, my work, call family.
 * Everything else is in the tabs, like for the others. Health alerts are not pushed at the patient here;
 * they are under More for whoever wants to look.
 */
export function PatientHome() {
  const colors = useColors();
  const styles = useStyles();
  const bar = useTabBarSpace();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const me = useSessionStore((s) => s.user);
  const circleId = circle?.id ?? '';
  const today = useToday(circleId);
  const contacts = useSosContacts();
  const switchToSimple = useSimpleModeSwitch();
  const [toast, setToast] = useState<string | null>(null);
  const closeToast = useCallback(() => setToast(null), []);

  // Re-render every minute so "Take now" / "At 8:00 PM" stays correct.
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 60_000);
    return () => clearInterval(timer);
  }, []);

  if (!circle) return null;

  const lowStock = lowStockMedicines(today.medications.data)[0];
  const actions: QuickAction[] = [
    { key: 'vitals', icon: 'health', label: t('today.quick.vitals'), tone: 'primary', onPress: () => router.push('/health/record') },
    { key: 'note', icon: 'editNote', label: t('today.quick.addNote'), tone: 'accent', onPress: () => router.push('/note/add') },
    { key: 'visit', icon: 'appointment', label: t('visits.plan'), tone: 'primary', onPress: () => router.push('/visit/add') },
    { key: 'task', icon: 'addTask', label: t('today.quick.addTask'), tone: 'primary', onPress: () => router.push('/task/add') },
  ];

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
          <View>
            <AppText variant="title">{t('own.home')}</AppText>
            <AppText color="textSecondary">{t('home.greeting', { name: me?.name?.split(' ')[0] ?? '' })}</AppText>
          </View>

          <SosBanner circleId={circleId} />
          <SosButton />
          <CheckInCard circleId={circleId} />
          <TurnOnCard />
          <VisitReminder circleId={circleId} />

          <DosesCard circleId={circleId} schedule={today.schedule} canRecord={can.recordDose} self onToast={setToast} />
          <RoutineCard circleId={circleId} />
          {lowStock ? (
            <LowStockChip name={lowStock.medication.name} daysLeft={lowStock.daysLeft} onPress={() => router.push('/medicine/shopping')} />
          ) : null}

          <HospitalCard onToast={setToast} />
          <QuickActions title={t('today.quick.title')} actions={actions} />
          <CallFamilyCard contacts={contacts} />
          <MyTasksCard circleId={circleId} tasks={today.tasks} canComplete={can.completeTask} onToast={setToast} />
          <PatientSummary circle={circle} />

          <View style={styles.simple}>
            <AppText color="textSecondary" align="center">
              {t('own.simpleHint')}
            </AppText>
            <Button title={t('more.simpleModeOn')} icon="elder" variant="secondary" onPress={switchToSimple} />
          </View>
        </View>
      </ScrollView>

      <Toast visible={!!toast} message={toast ?? ''} okLabel={t('common.ok')} onClose={closeToast} bottom={bar + Spacing.md} />
    </SafeArea>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1 },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.lg,
  },
  simple: { gap: Spacing.sm },
}));
