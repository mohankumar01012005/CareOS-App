import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, View } from 'react-native';

import {
  AlertBanner,
  HandoverCard,
  PatientSummary,
  QuickActions,
  type QuickAction,
} from '@/components/home/TodayCards';
import { DosesCard, MyTasksCard } from '@/components/home/DutyCards';
import { AppTopBar } from '@/components/navigation/AppTopBar';
import { SosBanner, SosButton } from '@/components/sos/SosParts';
import { canMark } from '@/features/routine/with-patient';
import { RoutineStrip, RoutineSummary } from '@/components/routine/RoutineButtons';
import { CheckInStatus } from '@/components/checkin/CheckInStatus';
import { TurnOnCard } from '@/components/notifications/TurnOnCard';
import { AppText, Toast } from '@/components/ui';
import { useTabBarSpace } from '@/components/navigation/TabBar';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { SafeArea } from '@/components/ui/SafeArea';
import { VisitReminder } from '@/components/visits/VisitCard';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useCircleMembers } from '@/features/circles/use-members';
import { useToday } from '@/features/today/use-today';
import { useSessionStore } from '@/store/session-store';

const ALERT_FRESH_MS = 24 * 60 * 60 * 1000;

/**
 * Home for a paid helper / attendant (plan §4 "My duty today"): only what they do on a shift —
 * medicines to give, the work given to them, write a note, record BP / sugar, call the family.
 */
export function HelperHome() {
  const colors = useColors();
  const styles = useStyles();
  const bar = useTabBarSpace();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const me = useSessionStore((s) => s.user);
  const circleId = circle?.id ?? '';
  const today = useToday(circleId);
  const members = useCircleMembers(circleId);
  const [toast, setToast] = useState<string | null>(null);
  const closeToast = useCallback(() => setToast(null), []);

  // Re-render every minute so "Give now" / "At 8:00 PM" and the health alert stay correct.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  if (!circle) return null;

  const alert = today.alert.data;
  const showAlert = !!alert && now - new Date(alert.recordedAt).getTime() < ALERT_FRESH_MS;

  // Main / second caretakers with a phone number, to call when something is wrong.
  const family = (members.data?.members ?? [])
    .filter((m) => (m.role === 'MAIN_CARETAKER' || m.role === 'SUB_CARETAKER') && m.user?.phone && m.user.id !== me?.id)
    .sort((a) => (a.role === 'MAIN_CARETAKER' ? -1 : 1))
    .slice(0, 2);

  const actions: QuickAction[] = [
    can.addNote && { key: 'note', icon: 'editNote', label: t('today.quick.addNote'), tone: 'accent', onPress: () => router.push('/note/add') },
    can.recordVitals && { key: 'vitals', icon: 'health', label: t('today.quick.vitals'), tone: 'primary', onPress: () => router.push('/health/record') },
    ...family.map((m) => ({
      key: `call-${m.user!.id}`,
      icon: 'call' as const,
      label: t('helper.call', { name: m.user!.name?.split(' ')[0] ?? '' }),
      tone: 'primary' as const,
      onPress: () => void Linking.openURL(`tel:${m.user!.phone}`),
    })),
  ].filter(Boolean) as QuickAction[];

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
            <AppText variant="title">{t('helper.title')}</AppText>
            <AppText color="textSecondary">{t('home.greeting', { name: me?.name?.split(' ')[0] ?? '' })}</AppText>
          </View>

          <PatientSummary circle={circle} />
          <CheckInStatus circleId={circleId} />

          <SosBanner circleId={circleId} />
          <TurnOnCard />

          {showAlert && alert ? <AlertBanner alert={alert} onPress={() => router.push('/health/alerts')} /> : null}

          <SosButton />

          <VisitReminder circleId={circleId} />

          <DosesCard circleId={circleId} schedule={today.schedule} canRecord={can.recordDose} onToast={setToast} />
          {canMark(circle) ? <RoutineStrip circleId={circleId} /> : <RoutineSummary circleId={circleId} />}
          <MyTasksCard circleId={circleId} tasks={today.tasks} canComplete={can.completeTask} onToast={setToast} />

          <QuickActions title={t('today.quick.title')} actions={actions} />

          {today.handover.data ? (
            <HandoverCard note={today.handover.data} onPress={() => router.navigate('/notes')} />
          ) : null}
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
}));
