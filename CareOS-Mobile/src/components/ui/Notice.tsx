import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing, type ColorName } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';

import { AppText } from './AppText';
import { Appear } from './Appear';
import { Icon, type IconName } from './Icon';

type Tone = 'info' | 'danger' | 'success' | 'warning';

const TONES: Record<Tone, { icon: IconName; fg: ColorName; bg: ColorName; border: ColorName }> = {
  info: { icon: 'info', fg: 'onPrimarySoft', bg: 'primarySoft', border: 'primaryBorder' },
  danger: { icon: 'error', fg: 'onDangerSoft', bg: 'dangerSoft', border: 'dangerBorder' },
  success: { icon: 'check', fg: 'onSuccessSoft', bg: 'successSoft', border: 'successBorder' },
  warning: { icon: 'warning', fg: 'onWarningSoft', bg: 'warningSoft', border: 'warningBorder' },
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
  const colors = useColors();
  const s = TONES[tone];
  return (
    <Appear
      from={6}
      delay={0}
      style={[styles.box, { backgroundColor: colors[s.bg], borderColor: colors[s.border] }]}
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
    </Appear>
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
