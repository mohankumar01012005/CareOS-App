import { useTranslation } from 'react-i18next';


import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { useSpeaker } from '@/features/speech/use-speaker';
import { useSettingsStore } from '@/store/settings-store';

type Props = {
  /** What to read. A function is only called when tapped (so long text is built lazily). */
  text: string | (() => string);
  /** Bigger button for Simple Mode. */
  large?: boolean;
};

/** 🔊 "Listen" — reads the screen's key text aloud. Hidden when Read aloud is off in More. */
export function SpeakButton({ text, large }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const enabled = useSettingsStore((s) => s.readAloud);
  const { speaking, toggle } = useSpeaker();
  if (!enabled) return null;

  const label = speaking ? t('speech.stop') : t('speech.listen');
  return (
    <Pressable
      onPress={() => toggle(typeof text === 'function' ? text() : text)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: speaking }}
      hitSlop={6}
      style={({ pressed }) => [styles.button, large && styles.large, speaking && styles.on, pressed && styles.pressed]}>
      <Icon name={speaking ? 'speakerOff' : 'speaker'} size={large ? 30 : 22} color={speaking ? 'onPrimary' : 'primary'} />
      <AppText variant={large ? 'title' : 'label'} color={speaking ? 'onPrimary' : 'primary'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  button: {
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  large: {
    minHeight: 64,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  on: {
    backgroundColor: colors.primary,
  },
  pressed: {
    opacity: 0.8,
  },
}));
