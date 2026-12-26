import type { ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, cardSurface, type ColorName } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { TEXT_SCALE, useSettingsStore } from '@/store/settings-store';

/** One question of a form in its own card: picture, question, small help line, then the answers. */
export function FormCard({ icon, title, hint, children }: { icon: IconName; title: string; hint?: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <Appear style={styles.card}>
      <View style={styles.head}>
        <View style={styles.badge}>
          <Icon name={icon} size={24} color="onPrimarySoft" />
        </View>
        <View style={styles.flex}>
          <AppText variant="titleMd" accessibilityRole="header">
            {title}
          </AppText>
          {hint ? (
            <AppText variant="small" color="textSecondary">
              {hint}
            </AppText>
          ) : null}
        </View>
      </View>
      {children}
    </Appear>
  );
}

/** A smaller question inside a card, with a line above it when it is not the first. */
export function SubQuestion({ label, first = false, children }: { label: string; first?: boolean; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={[styles.sub, !first && styles.subLine]}>
      <AppText variant="label">{label}</AppText>
      {children}
    </View>
  );
}

/** Answers side by side, two in a row (one in a row with large text). */
export function Choices({ label, children }: { label: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {children}
    </View>
  );
}

type Tone = 'primary' | 'success' | 'danger';

/** One big answer: picture + word, filled with colour and a tick when chosen. */
export function Choice({
  label,
  icon,
  face,
  tone = 'primary',
  selected,
  onPress,
}: {
  label: string;
  icon?: IconName;
  /** An emoji in place of the icon, for people who read little. */
  face?: string;
  tone?: Tone;
  selected: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  const large = useWindowDimensions().fontScale * TEXT_SCALE[useSettingsStore((s) => s.textSize)] > 1.15;
  const color: ColorName = selected ? 'onPrimary' : 'text';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.choice, large && styles.wide, selected ? styles[tone] : pressed && styles.pressed]}>
      {face ? (
        <AppText variant="titleMd">{face}</AppText>
      ) : icon ? (
        <Icon name={selected ? 'check' : icon} size={22} color={selected ? 'onPrimary' : tone} />
      ) : null}
      <AppText variant="label" color={color} style={styles.flex}>
        {label}
      </AppText>
      {/* Beside a face or a word alone: in the corner, so the word keeps its room. */}
      {selected && !icon ? (
        <View style={styles.tick}>
          <Icon name="check" size={16} color="onPrimary" />
        </View>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  sub: {
    gap: Spacing.sm,
  },
  subLine: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: Spacing.lg,
  },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  choice: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  wide: {
    flexBasis: '100%',
  },
  tick: {
    position: 'absolute',
    top: Spacing.xs,
    right: Spacing.xs,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  primary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  success: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  danger: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
  },
}));
