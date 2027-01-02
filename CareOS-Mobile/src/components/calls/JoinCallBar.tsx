import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EVERYONE } from '@/api/chat.api';
import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useCall } from '@/features/calls/call';
import { takeCall } from '@/features/calls/open-call';
import { useCallToJoin } from '@/features/calls/use-calls';
import { useActiveCircle } from '@/features/circles/use-circles';
import { makeStyles } from '@/hooks/use-theme';

/** The group is talking and I am not there: come in, also after "Decline" or a missed call. */
export function JoinCallBar({ card = false }: { card?: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle } = useActiveCircle();
  const call = useCallToJoin(circle?.id ?? '');
  const inCall = useCall((s) => !!s.active);
  if (!call || !circle || inCall) return null;
  const patientName = circle.careRecipient?.fullName ?? circle.name;
  const names = call.people.filter((p) => p.state === 'JOINED').map((p) => p.name);
  return (
    <View style={[styles.bar, card && styles.card]}>
      <Icon name={call.video ? 'video' : 'call'} size={26} color="success" />
      <View style={styles.flex}>
        <AppText variant="labelMd">{t('calls.groupNow')}</AppText>
        <AppText variant="small" color="textSecondary" numberOfLines={1}>
          {names.join(', ')}
        </AppText>
      </View>
      <Pressable
        onPress={() => takeCall({ circleId: circle.id, chatWith: EVERYONE, name: '', patientName, video: call.video, callId: call.id })}
        accessibilityRole="button"
        accessibilityLabel={t('calls.join')}
        style={styles.join}>
        <AppText variant="label" color="onCall">
          {t('calls.join')}
        </AppText>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, backgroundColor: colors.successSoft, borderWidth: 1, borderColor: colors.successBorder },
  card: { borderRadius: Radius.lg },
  flex: { flex: 1 },
  join: { minHeight: TouchTarget.min, justifyContent: 'center', paddingHorizontal: Spacing.lg, borderRadius: Radius.pill, backgroundColor: colors.callAnswer },
}));
