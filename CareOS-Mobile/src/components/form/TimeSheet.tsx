import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, BottomSheet, Button } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { formatClock } from '@/utils/time';

const HOURS = Array.from({ length: 18 }, (_, i) => i + 5); // 5 AM … 10 PM
const ALL_HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = ['00', '15', '30', '45'];

/** Pick a time with two taps: the hour, then the quarter. */
export function TimeSheet({
  visible,
  value,
  allDay = false,
  clearLabel,
  onClose,
  onPick,
}: {
  visible: boolean;
  value: string | null;
  /** When something happened: every hour, and there is always a time. */
  allDay?: boolean;
  clearLabel?: string;
  onClose: () => void;
  onPick: (time: string | null) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [hour, setHour] = useState<number | null>(value ? Number(value.split(':')[0]) : null);
  const [minute, setMinute] = useState(value ? value.split(':')[1] : '00');
  const time = hour === null ? null : `${String(hour).padStart(2, '0')}:${minute}`;

  return (
    <BottomSheet visible={visible} title={t('taskForm.pickTime')} onClose={onClose}>
      <AppText variant="labelMd">{t('taskForm.hour')}</AppText>
      <View style={styles.hours}>
        {(allDay ? ALL_HOURS : HOURS).map((h) => {
          const label = formatClock(`${h}:00`)?.replace(':00', '') ?? '';
          const selected = hour === h;
          return (
            <Pressable
              key={h}
              onPress={() => setHour(h)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[styles.choice, styles.hour, selected && styles.on]}>
              <AppText variant="labelMd" color={selected ? 'onPrimary' : 'text'}>
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText variant="labelMd">{t('taskForm.minute')}</AppText>
      <View style={styles.minutes}>
        {MINUTES.map((m) => (
          <Pressable
            key={m}
            onPress={() => setMinute(m)}
            accessibilityRole="radio"
            accessibilityState={{ selected: minute === m }}
            style={[styles.choice, styles.minute, minute === m && styles.on]}>
            <AppText variant="labelMd" color={minute === m ? 'onPrimary' : 'text'}>
              :{m}
            </AppText>
          </Pressable>
        ))}
      </View>
      <Button
        title={time ? t('taskForm.setTime', { time: formatClock(time) }) : t('taskForm.pickHour')}
        icon="check"
        disabled={!time}
        onPress={() => onPick(time)}
      />
      {allDay ? null : <Button title={clearLabel ?? t('taskForm.clearTime')} variant="ghost" onPress={() => onPick(null)} />}
    </BottomSheet>
  );
}

const useStyles = makeStyles((colors) => ({
  hours: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  minutes: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  choice: {
    minHeight: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  hour: {
    width: '22%',
    flexGrow: 1,
  },
  minute: {
    flex: 1,
  },
  on: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
}));
