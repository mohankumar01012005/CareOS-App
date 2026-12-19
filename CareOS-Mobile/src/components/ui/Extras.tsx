import { useEffect } from 'react';
import { Pressable, View } from 'react-native';

import { Radius, Spacing, TouchTarget, type ColorName } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

// ---------------------------------------------------------------------------
// Pill — small rounded status/info chip (icon + text + colour)
// ---------------------------------------------------------------------------

export type PillTone = 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'muted';

/**
 * What each colour means, the same on every screen:
 * green = done / normal, orange = due / needs a look, red = missed / urgent / critical,
 * teal = what or who it is (role, type of task or note, photo), saffron = handover, grey = other facts.
 */
const PILL: Record<PillTone, { bg: ColorName; fg: ColorName; border: ColorName }> = {
  primary: { bg: 'primarySoft', fg: 'onPrimarySoft', border: 'primaryBorder' },
  accent: { bg: 'accentSoft', fg: 'onAccentSoft', border: 'accentBorder' },
  success: { bg: 'successSoft', fg: 'onSuccessSoft', border: 'successBorder' },
  warning: { bg: 'warningSoft', fg: 'onWarningSoft', border: 'warningBorder' },
  danger: { bg: 'dangerSoft', fg: 'onDangerSoft', border: 'dangerBorder' },
  muted: { bg: 'surfaceMuted', fg: 'textSecondary', border: 'border' },
};

export function Pill({ tone, icon, label, iconSize = 16 }: { tone: PillTone; icon?: IconName; label: string; iconSize?: number }) {
  const colors = useColors();
  const styles = useStyles();
  const p = PILL[tone];
  return (
    <View style={[styles.pill, { backgroundColor: colors[p.bg], borderColor: colors[p.border] }]}>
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
  const colors = useColors();
  const styles = useStyles();
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max, now: value }}>
      <View style={[styles.fill, { width: `${pct}%`, backgroundColor: colors[color] }]} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Divider with a word in the middle ("or")
// ---------------------------------------------------------------------------

export function OrDivider({ label }: { label: string }) {
  const styles = useStyles();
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
  const colors = useColors();
  const styles = useStyles();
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
          error && !checked && { borderColor: colors.danger },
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
  const styles = useStyles();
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
        <AppText variant="small" color="onInverse" style={styles.flex}>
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

const useStyles = makeStyles((colors) => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs - 1,
    borderWidth: 1,
    borderRadius: Radius.pill,
  },
  track: {
    width: '100%',
    height: 10,
    borderRadius: Radius.pill,
    backgroundColor: colors.surfaceMuted,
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
    backgroundColor: colors.border,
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
    borderColor: colors.textSecondary,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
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
    backgroundColor: colors.inverse,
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
}));
