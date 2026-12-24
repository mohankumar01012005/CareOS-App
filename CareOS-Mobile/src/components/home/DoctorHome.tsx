import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { VitalType } from '@/api/today.api';
import { PatientSummary, QuickActions, type QuickAction } from '@/components/home/TodayCards';
import { SosBanner } from '@/components/sos/SosParts';
import { VisitRequests } from '@/components/visits/VisitCard';
import { AppTopBar } from '@/components/navigation/AppTopBar';
import { AppText, Button, ErrorState, Icon, type IconName, LoadingState, Pill } from '@/components/ui';
import { useTabBarSpace } from '@/components/navigation/TabBar';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { SafeArea } from '@/components/ui/SafeArea';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { MaxContentWidth, Radius, Spacing, type ColorName, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { adherencePercent, medLine, VITAL_ORDER } from '@/features/health/brief-format';
import { formatReading, isVitalTab, UNITS } from '@/features/health/labels';
import { useDoctorsBrief } from '@/features/health/use-health';
import { useSessionStore } from '@/store/session-store';
import { dayTime, shortDate } from '@/utils/date-labels';

/** The doctor's Home looks at the last week; the full Doctor's Brief screen covers 30 days. */
const DAYS = 7;
const MAX_MEDS = 6;
const MAX_NOTES = 3;

/**
 * Home for a doctor (plan §4): a quick patient summary — illnesses and allergies, how many
 * medicines were taken, abnormal readings, latest reading of each kind (tap → trend), current
 * medicines, symptoms and recent notes, and the Doctor's Brief. Built from GET …/health/doctors-brief.
 */
export function DoctorHome() {
  const colors = useColors();
  const styles = useStyles();
  const bar = useTabBarSpace();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const me = useSessionStore((s) => s.user);
  const brief = useDoctorsBrief(circle?.id ?? '', DAYS);

  if (!circle) return null;
  const b = brief.data;

  const actions: QuickAction[] = [
    { key: 'trends', icon: 'trend', label: t('doctor.trends'), tone: 'primary', onPress: () => router.push('/health/trends') },
    { key: 'alerts', icon: 'warning', label: t('doctor.alerts'), tone: 'primary', onPress: () => router.push('/health/alerts') },
    can.recordVitals && { key: 'vitals', icon: 'health', label: t('today.quick.vitals'), tone: 'primary', onPress: () => router.push('/health/record') },
    can.addNote && { key: 'note', icon: 'editNote', label: t('today.quick.addNote'), tone: 'accent', onPress: () => router.push('/note/add') },
  ].filter(Boolean) as QuickAction[];

  let body: ReactNode;
  if (!b && brief.isPending) {
    body = <LoadingState />;
  } else if (!b) {
    body = (
      <ErrorState message={t(getErrorMessageKey(brief.error))} onRetry={() => brief.refetch()} retrying={brief.isFetching} />
    );
  } else {
    const r = b.careRecipient;
    const adherence = adherencePercent(b.medications);
    const alerts = b.abnormalAlerts.length;
    const symptoms = b.symptoms.activeCount;
    const readings = VITAL_ORDER.filter((v) => b.vitalSummary[v]?.count);
    const notes = b.recentHandoverObservations.slice(0, MAX_NOTES);

    body = (
      <>
        {r.knownConditions?.length || r.allergies?.length ? (
          <Appear style={styles.card}>
            {r.knownConditions?.length ? (
              <View style={styles.factRow}>
                <Icon name="clinicalNotes" size={22} color="primary" />
                <AppText style={styles.flex}>{t('brief.conditions', { list: r.knownConditions.join(', ') })}</AppText>
              </View>
            ) : null}
            {r.allergies?.length ? (
              <View style={[styles.factRow, styles.allergy]}>
                <Icon name="warning" size={22} color="danger" />
                <AppText variant="label" color="onDangerSoft" style={styles.flex}>
                  {t('brief.allergies', { list: r.allergies.join(', ') })}
                </AppText>
              </View>
            ) : null}
          </Appear>
        ) : null}

        <View>
          <AppText variant="labelSm" color="textSecondary">
            {t('brief.window', { days: DAYS })}
          </AppText>
          <View style={styles.stats}>
            <Stat
              icon="medicine"
              value={adherence === null ? '--' : `${adherence}%`}
              label={t('brief.medsTaken')}
              tone={adherence === null ? 'muted' : adherence >= 80 ? 'success' : adherence >= 50 ? 'warning' : 'danger'}
              onPress={() => router.push('/medicine/all')}
            />
            <Stat
              icon="warning"
              value={String(alerts)}
              label={t('brief.abnormalReadings')}
              tone={alerts > 0 ? 'danger' : 'success'}
              onPress={() => router.push('/health/alerts')}
            />
            <Stat
              icon="health"
              value={String(symptoms)}
              label={t('doctor.symptoms')}
              tone={symptoms > 0 ? 'warning' : 'success'}
            />
          </View>
        </View>

        <Button title={t('doctor.openBrief')} icon="summarize" onPress={() => router.push('/health/brief')} />

        <Section icon="trend" title={t('doctor.latestReadings')} onSeeAll={() => router.push('/health/trends')}>
          {readings.length === 0 ? (
            <AppText color="textSecondary">{t('brief.noReadings')}</AppText>
          ) : (
            readings.map((v: VitalType, i) => {
              const s = b.vitalSummary[v]!;
              const unit = UNITS[v] ? ` ${UNITS[v]}` : '';
              const content = (
                <>
                  <View style={styles.flex}>
                    <AppText variant="label">{t(`health.typeName.${v}`, { defaultValue: v })}</AppText>
                    <AppText variant="titleMd">{`${formatReading(v, s.latest)}${unit}`}</AppText>
                    <AppText variant="small" color="textSecondary">
                      {dayTime(t, s.latestRecordedAt)}
                    </AppText>
                  </View>
                  <Pill
                    tone={s.abnormalCount > 0 ? 'danger' : 'success'}
                    icon={s.abnormalCount > 0 ? 'warning' : 'check'}
                    iconSize={14}
                    label={s.abnormalCount > 0 ? t('doctor.notNormal', { count: s.abnormalCount }) : t('doctor.allNormal')}
                  />
                </>
              );
              return isVitalTab(v) ? (
                <Pressable
                  key={v}
                  onPress={() => router.push({ pathname: '/health/trends', params: { type: v } })}
                  accessibilityRole="button"
                  style={[styles.row, i > 0 && styles.divider]}>
                  {content}
                  <Icon name="chevronRight" size={22} color="textSecondary" />
                </Pressable>
              ) : (
                <View key={v} style={[styles.row, i > 0 && styles.divider]}>
                  {content}
                </View>
              );
            })
          )}
        </Section>

        <Section icon="medicine" title={t('brief.medicines')} onSeeAll={() => router.push('/medicine/all')}>
          {b.medications.list.length === 0 ? (
            <AppText color="textSecondary">{t('brief.noMedicines')}</AppText>
          ) : (
            <>
              {b.medications.list.slice(0, MAX_MEDS).map((m, i) => (
                <Pressable
                  key={m.id}
                  onPress={() => router.push({ pathname: '/medicine/[id]', params: { id: m.id } })}
                  accessibilityRole="button"
                  style={[styles.row, i > 0 && styles.divider]}>
                  <Icon name="medicine" size={20} color="primary" />
                  <AppText style={styles.flex}>{medLine(t, m)}</AppText>
                  <Icon name="chevronRight" size={22} color="textSecondary" />
                </Pressable>
              ))}
              {b.medications.list.length > MAX_MEDS ? (
                <AppText variant="small" color="textSecondary">
                  {t('doctor.moreMeds', { count: b.medications.list.length - MAX_MEDS })}
                </AppText>
              ) : null}
            </>
          )}
        </Section>

        <Section icon="notes" title={t('brief.symptomsNotes')} onSeeAll={() => router.navigate('/notes')}>
          {b.symptoms.active.length === 0 && notes.length === 0 ? (
            <AppText color="textSecondary">{t('brief.nothingNew')}</AppText>
          ) : (
            <>
              {b.symptoms.active.map((s, i) => (
                <View key={s.id} style={[styles.row, i > 0 && styles.divider]}>
                  <Icon name="health" size={20} color={s.severity === 'SEVERE' || s.severity === 'CRITICAL' ? 'danger' : 'warning'} />
                  <AppText style={styles.flex}>
                    {t('brief.symptomLine', {
                      name: t(`health.symptoms.${s.symptomCategory}`, { defaultValue: s.symptomName }),
                      severity: t(`health.severities.${s.severity}`),
                      when: dayTime(t, s.onsetTime),
                    })}
                  </AppText>
                </View>
              ))}
              {notes.map((n, i) => (
                <View key={n.id} style={[styles.note, (i > 0 || b.symptoms.active.length > 0) && styles.divider]}>
                  <View style={styles.noteMeta}>
                    {n.urgency === 'URGENT' ? (
                      <Pill tone="danger" icon="priorityHigh" iconSize={14} label={t('doctor.urgent')} />
                    ) : null}
                    <AppText variant="small" color="textSecondary" style={styles.flex}>
                      {[n.authorName, shortDate(t, n.noteDate)].filter(Boolean).join(' • ')}
                    </AppText>
                  </View>
                  <AppText numberOfLines={3}>{n.content}</AppText>
                </View>
              ))}
            </>
          )}
        </Section>
      </>
    );
  }

  return (
    <SafeArea style={styles.safe} edges={['top', 'left', 'right']}>
      <AppTopBar />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: bar + Spacing.xl }]}
        refreshControl={
          <PullRefresh
            refreshing={brief.isRefetching}
            onRefresh={() => void brief.refetch()}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }>
        <View style={styles.content}>
          <View>
            <AppText variant="title">{t('doctor.title')}</AppText>
            <AppText color="textSecondary">{t('home.greeting', { name: me?.name?.split(' ')[0] ?? '' })}</AppText>
          </View>
          <PatientSummary circle={circle} />
          <SosBanner circleId={circle.id} />
          <VisitRequests circleId={circle.id} />
          {body}
          <QuickActions title={t('today.quick.title')} actions={actions} />
        </View>
      </ScrollView>
    </SafeArea>
  );
}

const STAT_COLORS: Record<'success' | 'warning' | 'danger' | 'muted', { bg: ColorName; fg: ColorName; icon: ColorName }> = {
  success: { bg: 'successSoft', fg: 'onSuccessSoft', icon: 'success' },
  warning: { bg: 'warningSoft', fg: 'onWarningSoft', icon: 'warning' },
  danger: { bg: 'dangerSoft', fg: 'onDangerSoft', icon: 'danger' },
  muted: { bg: 'surfaceMuted', fg: 'textSecondary', icon: 'textSecondary' },
};

function Stat({
  icon,
  value,
  label,
  tone,
  onPress,
}: {
  icon: IconName;
  value: string;
  label: string;
  tone: keyof typeof STAT_COLORS;
  onPress?: () => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const c = STAT_COLORS[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${label}: ${value}`}
      style={({ pressed }) => [styles.stat, { backgroundColor: colors[c.bg] }, pressed && styles.pressed]}>
      <Icon name={icon} size={22} color={c.icon} />
      <AppText variant="title" color={c.fg}>
        {value}
      </AppText>
      <AppText variant="labelSm" color={c.fg} align="center">
        {label}
      </AppText>
    </Pressable>
  );
}

function Section({
  icon,
  title,
  onSeeAll,
  children,
}: {
  icon: IconName;
  title: string;
  onSeeAll: () => void;
  children: ReactNode;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <Appear style={styles.card}>
      <View style={styles.header}>
        <Icon name={icon} size={24} color="primary" />
        <AppText variant="titleMd" style={styles.flex}>
          {title}
        </AppText>
        <Pressable onPress={onSeeAll} accessibilityRole="link" style={styles.seeAll} hitSlop={8}>
          <AppText variant="labelMd" color="primary">
            {t('today.seeAll')}
          </AppText>
        </Pressable>
      </View>
      {children}
    </Appear>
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
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  seeAll: { minHeight: 48, justifyContent: 'center', paddingHorizontal: Spacing.xs },
  flex: { flex: 1, flexShrink: 1 },
  factRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  allergy: { backgroundColor: colors.dangerSoft, borderRadius: Radius.sm, padding: Spacing.md },
  stats: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  stat: {
    flex: 1,
    minHeight: 96,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  pressed: { opacity: 0.8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 48 },
  note: { gap: Spacing.xs },
  noteMeta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.sm },
  divider: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: Spacing.md },
}));
