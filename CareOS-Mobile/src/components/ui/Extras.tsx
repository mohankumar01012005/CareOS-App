import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Radius, Spacing, TouchTarget, type ColorName } from '@/constants/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

// ---------------------------------------------------------------------------
// Pill — small rounded status/info chip (icon + text + colour)
// ---------------------------------------------------------------------------

export type PillTone = 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'muted';

const PILL: Record<PillTone, { bg: ColorName; fg: ColorName }> = {
  primary: { bg: 'primarySoft', fg: 'onPrimarySoft' },
  accent: { bg: 'accentSoft', fg: 'onAccentSoft' },
  success: { bg: 'successSoft', fg: 'onSuccessSoft' },
  warning: { bg: 'warningSoft', fg: 'onWarningSoft' },
  danger: { bg: 'dangerSoft', fg: 'onDangerSoft' },
  muted: { bg: 'surfaceMuted', fg: 'textSecondary' },
};

export function Pill({ tone, icon, label, iconSize = 16 }: { tone: PillTone; icon?: IconName; label: string; iconSize?: number }) {
  const p = PILL[tone];
  return (
    <View style={[styles.pill, { backgroundColor: Colors[p.bg] }]}>
      {icon ? <Icon name={icon} size={iconSize} color={p.fg} /> : null}
      <AppText variant="labelSm" color={p.fg}>
        {label}
      </AppText>
    </View>
  );
}

// ---------------------------------------------------------------------------
// ProgressBar
// ---------------------------------------------------------------------------

export function ProgressBar({ value, max, color = 'primary' }: { value: number; max: number; color?: ColorName }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max, now: value }}>
      <View style={[styles.fill, { width: `${pct}%`, backgroundColor: Colors[color] }]} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Divider with a word in the middle ("or")
// ---------------------------------------------------------------------------

export function OrDivider({ label }: { label: string }) {
  return (
    <View style={styles.dividerRow}>
      <View style={styles.line} />
      <AppText variant="small" color="textSecondary">
        {label}
      </AppText>
      <View style={styles.line} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Checkbox row
// ---------------------------------------------------------------------------

export function Checkbox({
  checked,
  onChange,
  label,
  error,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  error?: boolean;
}) {
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      style={styles.checkRow}>
      <View
        style={[
          styles.box,
          checked && styles.boxChecked,
          error && !checked && { borderColor: Colors.danger },
        ]}>
        {checked ? <Icon name="check" size={18} color="onPrimary" /> : null}
      </View>
      <AppText variant="small" style={styles.flex}>
        {label}
      </AppText>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Toast — dark bar at the bottom with an OK button; hides itself after a few seconds
// ---------------------------------------------------------------------------

export function Toast({
  message,
  visible,
  onClose,
  okLabel,
  bottom = Spacing.xl,
  icon = 'info',
  actionLabel,
  onAction,
  duration = 4000,
}: {
  message: string;
  visible: boolean;
  onClose: () => void;
  okLabel: string;
  bottom?: number;
  icon?: IconName;
  /** Optional action instead of OK, e.g. UNDO. */
  actionLabel?: string;
  onAction?: () => void;
  duration?: number;
}) {
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [visible, onClose, duration, message]);

  if (!visible) return null;
  return (
    <View style={[styles.toast, { bottom }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <View style={styles.toastText}>
        <Icon name={icon} size={20} color="accent" />
        <AppText variant="small" color="surface" style={styles.flex}>
          {message}
        </AppText>
      </View>
      <Pressable
        onPress={onAction ?? onClose}
        accessibilityRole="button"
        accessibilityLabel={actionLabel ?? okLabel}
        style={styles.toastButton}>
        <AppText variant="labelMd" color="accent">
          {actionLabel ?? okLabel}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  track: {
    width: '100%',
    height: 10,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TouchTarget.min,
    paddingVertical: Spacing.xs,
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Colors.textSecondary,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  flex: {
    flex: 1,
  },
  toast: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.text,
    // Floating element: the only place the design allows a shadow.
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  toastText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  toastButton: {
    minHeight: 36,
    paddingHorizontal: Spacing.sm,
    justifyContent: 'center',
  },
});
