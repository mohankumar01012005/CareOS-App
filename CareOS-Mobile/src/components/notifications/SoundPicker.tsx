import { useAudioPlayer } from 'expo-audio';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Chip } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { REMINDER_SOUNDS, type ReminderSound } from '@/features/notifications/sounds';
import { makeStyles } from '@/hooks/use-theme';
import { useSettingsStore } from '@/store/settings-store';

const SOURCES = {
  bell: require('@/assets/sounds/reminder_bell.wav'),
  chime: require('@/assets/sounds/reminder_chime.wav'),
  long: require('@/assets/sounds/reminder_long.wav'),
};

/** Sound of the medicine reminders on this phone. A tap picks it and plays it. */
export function SoundPicker() {
  const styles = useStyles();
  const { t } = useTranslation();
  const sound = useSettingsStore((s) => s.reminderSound);
  const setSound = useSettingsStore((s) => s.setReminderSound);
  const player = useAudioPlayer(null);

  const pick = (next: ReminderSound) => {
    setSound(next);
    player.pause();
    if (next === 'phone') return;
    player.replace(SOURCES[next]);
    player.play();
  };

  return (
    <>
      <AppText variant="label">{t('notif.sound')}</AppText>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t('notif.sound')}>
        {REMINDER_SOUNDS.map((s) => (
          <Chip key={s} icon="speaker" label={t(`notif.sounds.${s}`)} selected={s === sound} onPress={() => pick(s)} />
        ))}
      </View>
      <AppText variant="small" color="textSecondary">
        {t('notif.soundHelp')}
      </AppText>
    </>
  );
}

const useStyles = makeStyles(() => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
}));
