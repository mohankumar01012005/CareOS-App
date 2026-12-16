import { StyleSheet, View } from 'react-native';

import { Colors, Radius, Spacing, type ColorName } from '@/constants/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type Status = 'done' | 'due' | 'missed' | 'info';

const STATUS: Record<Status, { icon: IconName; fg: ColorName; bg: ColorName }> = {
  done: { icon: 'check', fg: 'onSuccessSoft', bg: 'successSoft' },
  due: { icon: 'time', fg: 'onWarningSoft', bg: 'warningSoft' },
  missed: { icon: 'error', fg: 'onDangerSoft', bg: 'dangerSoft' },
  info: { icon: 'info', fg: 'info', bg: 'infoSoft' },
};

/** Icon + word + colour together, so status is clear even without reading or colour vision. */
export function StatusBadge({ status, label }: { status: Status; label: string }) {
  const s = STATUS[status];
  return (
    <View style={[styles.badge, { backgroundColor: Colors[s.bg] }]} accessibilityLabel={label}>
      <Icon name={s.icon} size={16} color={s.fg} />
      <AppText variant="labelSm" color={s.fg}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
});
