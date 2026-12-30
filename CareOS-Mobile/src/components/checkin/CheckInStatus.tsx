import { router } from 'expo-router';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import type { CheckIns } from '@/api/checkin.api';
import { AppText, Button, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, cardSurface } from '@/constants/theme';
import { FEELING_ICON, familyStatus, statusTone, type Status } from '@/features/checkin/checkin';
import { useCheckIns } from '@/features/checkin/use-checkin';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useCircleMembers } from '@/features/circles/use-members';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { formatClock, formatTimeOfDay } from '@/utils/time';

export const statusText = (t: TFunction, status: Status, name: string, plan: CheckIns['plan']) =>
  status.kind === 'said'
    ? t(`checkin.said.${status.entry.feeling}`, { name })
    : status.kind === 'late'
      ? t('checkin.late', { name, time: formatClock(plan.time) ?? '' })
      : t('checkin.none', { name });

export const usePatientName = () => {
  const { circle } = useActiveCircle();
  return (circle?.careRecipient?.fullName ?? circle?.name ?? '').split(' ')[0];
};

/** On Home of the family and the helper: how the patient is today. Not shown while nobody uses it. A tap opens the `page`. */
export function CheckInStatus({ circleId, page = false }: { circleId: string; page?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const name = usePatientName();
  const { data } = useCheckIns(circleId);
  const status = familyStatus(data);
  if (!data || !status) return null;

  const tone = statusTone(status);
  const said = status.kind === 'said' ? status.entry : null;
  const text = statusText(t, status, name, data.plan);
  const detail = said ? formatTimeOfDay(said.at) : null;

  return (
    <View style={[styles.card, { backgroundColor: colors[tone.bg], borderColor: colors[tone.border] }]}>
      <Pressable
        appear
        testID="checkin-status"
        disabled={page}
        onPress={() => router.push('/checkin')}
        accessibilityRole={page ? 'text' : 'button'}
        accessibilityLabel={[text, detail].filter(Boolean).join(', ')}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <Icon name={said ? FEELING_ICON[said.feeling] : status.kind === 'late' ? 'warning' : 'time'} size={28} color={tone.fg} />
        <View style={styles.flex}>
          <AppText variant="label" color={tone.fg}>
            {text}
          </AppText>
          {detail ? (
            <AppText variant="small" color={tone.fg}>
              {detail}
            </AppText>
          ) : null}
        </View>
        {page ? null : <Icon name="chevronRight" size={24} color={tone.fg} />}
      </Pressable>
      {status.kind === 'late' || (said && said.feeling !== 'OK') ? <ContactPatient circleId={circleId} /> : null}
    </View>
  );
}

/** Call the patient; without a number, write to them. */
export function ContactPatient({ circleId }: { circleId: string }) {
  const { t } = useTranslation();
  const name = usePatientName();
  const members = useCircleMembers(circleId);
  const user = members.data?.members.find((m) => m.role === 'CARE_RECEIVER')?.user;
  if (!user) return null;
  const { phone, id } = user;
  return phone ? (
    <Button title={t('simple.call', { name })} icon="call" onPress={() => void Linking.openURL(`tel:${phone}`)} />
  ) : (
    <Button title={t('checkin.write', { name })} icon="chat" onPress={() => router.push({ pathname: '/chat/[id]', params: { id } })} />
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  card: { ...cardSurface(colors), padding: Spacing.md, gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 48 },
  pressed: { opacity: 0.7 },
}));
