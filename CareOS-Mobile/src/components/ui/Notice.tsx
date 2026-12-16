import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Radius, Spacing, type ColorName } from '@/constants/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type Tone = 'info' | 'danger' | 'success' | 'warning';

const TONES: Record<Tone, { icon: IconName; fg: ColorName; bg: ColorName; border: string }> = {
  info: { icon: 'info', fg: 'onPrimarySoft', bg: 'primarySoft', border: 'rgba(15,107,92,0.3)' },
  danger: { icon: 'error', fg: 'onDangerSoft', bg: 'dangerSoft', border: 'rgba(192,57,43,0.3)' },
  success: { icon: 'check', fg: 'onSuccessSoft', bg: 'successSoft', border: 'rgba(46,125,79,0.3)' },
  warning: { icon: 'warning', fg: 'onWarningSoft', bg: 'warningSoft', border: 'rgba(217,138,0,0.3)' },
};

type NoticeProps = {
  tone?: Tone;
  /** Bold first line (optional). */
  title?: string;
  message: string;
  icon?: IconName;
  children?: ReactNode;
};

/** Soft coloured banner (kit style): icon + text on a tinted background with a matching thin border. */
export function Notice({ tone = 'info', title, message, icon, children }: NoticeProps) {
  const s = TONES[tone];
  return (
    <View
      style={[styles.box, { backgroundColor: Colors[s.bg], borderColor: s.border }]}
      accessibilityRole={tone === 'danger' ? 'alert' : undefined}
      accessibilityLiveRegion="polite">
      <View style={styles.row}>
        <Icon name={icon ?? s.icon} size={22} color={s.fg} />
        <View style={styles.flex}>
          {title ? (
            <AppText variant="labelMd" color={s.fg}>
              {title}
            </AppText>
          ) : null}
          <AppText variant="small" color={s.fg}>
            {message}
          </AppText>
        </View>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
