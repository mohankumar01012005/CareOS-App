import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { DoctorVisit } from '@/api/visits.api';
import { AppText, Icon, Pill } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, cardSurface } from '@/constants/theme';
import { useVisits } from '@/features/visits/use-visits';
import { REQUEST_LOOK, homeVisit, requestState, requestsFor, visitWhen } from '@/features/visits/visits';
import { useSessionStore } from '@/store/session-store';
import { makeStyles } from '@/hooks/use-theme';
import { daysFromToday } from '@/utils/time';

/** One visit: day and time first, then the doctor and the place. */
export function VisitCard({ visit, title, onHold }: { visit: DoctorVisit; title?: string; onHold?: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const over = daysFromToday(visit.date) < 0;
  const when = visitWhen(t, visit);
  const planned = visit.status === 'PLANNED';
  const left = visit.carry.filter((c) => !c.done).length;
  const asked = requestState(visit);

  return (
    <Pressable appear
      onPress={() => router.push({ pathname: '/visit/[id]', params: { id: visit.id } })}
      onLongPress={onHold}
      quiet
      accessibilityHint={onHold && t('chat.hold')}
      accessibilityRole="button"
      accessibilityLabel={[title, when, visit.doctorName, visit.place].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.iconBox}>
        <Icon name="doctor" size={26} color="onPrimarySoft" />
      </View>
      <View style={styles.flex}>
        {title ? (
          <AppText variant="labelMd" color="textSecondary">
            {title}
          </AppText>
        ) : null}
        <AppText variant="titleMd">{when}</AppText>
        <AppText>{[visit.doctorName, visit.place].filter(Boolean).join(' • ')}</AppText>
        <View style={styles.pills}>
          {visit.status === 'DONE' ? <Pill tone="success" icon="check" label={t('visits.status.DONE')} /> : null}
          {visit.status === 'CANCELLED' && asked !== 'CANCELLED' ? <Pill tone="muted" icon="cancel" label={t('visits.status.CANCELLED')} /> : null}
          {asked && visit.status !== 'DONE' ? <Pill {...REQUEST_LOOK[asked]} label={t(`visits.request.${asked}`)} /> : null}
          {planned && over ? <Pill tone="warning" icon="editNote" label={t('visits.howWasIt')} /> : null}
          {planned && !over && left ? <Pill tone="muted" icon="listAlt" label={t('visits.leftToPack', { count: left })} /> : null}
        </View>
      </View>
      <Icon name="chevronRight" size={24} color="textSecondary" />
    </Pressable>
  );
}

/** On Home: a visit in the next days, or one that just was and has no result yet. Nothing otherwise. */
export function VisitReminder({ circleId }: { circleId: string }) {
  const { t } = useTranslation();
  const visit = homeVisit(useVisits(circleId).data);
  return visit ? <VisitCard visit={visit} title={t('visits.homeTitle')} /> : null;
}

/** On Doctor Home: visits the family asked this doctor for, nearest first. Nothing when there are none. */
export function VisitRequests({ circleId }: { circleId: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const me = useSessionStore((s) => s.user?.id);
  const asks = requestsFor(useVisits(circleId).data, me);
  if (!asks.length) return null;
  return (
    <View style={styles.group}>
      <AppText variant="titleMd">{t('visits.requestsTitle')}</AppText>
      {asks.map((v) => (
        <VisitCard key={v.id} visit={v} />
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    ...cardSurface(colors),
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  flex: {
    flex: 1,
  },
  group: {
    gap: Spacing.sm,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
}));
