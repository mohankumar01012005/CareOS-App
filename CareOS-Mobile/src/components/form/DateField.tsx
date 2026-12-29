import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, BottomSheet, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { dayLabel, fullDate, monthDays, monthName, weekdayLetter } from '@/utils/date-labels';
import { localDateString, toLocalDate } from '@/utils/time';

/** A day from today on (`past`: up to today), picked from a month calendar with big squares. */
export function DateField({ label, value, onChange, past = false }: { label: string; value: string; onChange: (date: string) => void; past?: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const text = dayLabel(t, value);
  return (
    <View style={styles.field}>
      <AppText variant="labelMd">{label}</AppText>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${text}`}
        style={({ pressed }) => [styles.box, pressed && styles.pressed]}>
        <Icon name="calendar" size={22} color="primary" />
        <AppText style={styles.flex}>{text}</AppText>
        <Icon name="expand" size={22} color="textSecondary" />
      </Pressable>
      <BottomSheet visible={open} title={label} onClose={() => setOpen(false)}>
        <Month
          value={value}
          past={past}
          onPick={(date) => {
            onChange(date);
            setOpen(false);
          }}
        />
      </BottomSheet>
    </View>
  );
}

function Month({ value, past, onPick }: { value: string; past: boolean; onPick: (date: string) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const start = toLocalDate(value);
  const [shown, setShown] = useState({ year: start.getFullYear(), month: start.getMonth() });
  const now = new Date();
  const today = localDateString(now);
  const noEarlier = !past && new Date(shown.year, shown.month, 1) <= now;
  const noLater = past && new Date(shown.year, shown.month + 1, 1) > now;
  const go = (by: 1 | -1) => {
    const d = new Date(shown.year, shown.month + by, 1);
    setShown({ year: d.getFullYear(), month: d.getMonth() });
  };

  return (
    <View style={styles.field}>
      <View style={styles.head}>
        <Pressable
          onPress={() => go(-1)}
          disabled={noEarlier}
          accessibilityRole="button"
          accessibilityState={{ disabled: noEarlier }}
          accessibilityLabel={t('dates.prevMonth')}
          style={[styles.arrow, noEarlier && styles.off]}>
          <Icon name="back" size={24} color="primary" />
        </Pressable>
        <AppText variant="titleMd" align="center" style={styles.flex}>
          {`${monthName(t, shown.month)} ${shown.year}`}
        </AppText>
        <Pressable
          onPress={() => go(1)}
          disabled={noLater}
          accessibilityRole="button"
          accessibilityState={{ disabled: noLater }}
          accessibilityLabel={t('dates.nextMonth')}
          style={[styles.arrow, noLater && styles.off]}>
          <Icon name="forward" size={24} color="primary" />
        </Pressable>
      </View>
      <View style={styles.grid}>
        {Array.from({ length: 7 }, (_, i) => (
          <View key={`w${i}`} style={styles.letter}>
            {/* 1 January 2023 was a Sunday. */}
            <AppText variant="small" color="textSecondary">
              {weekdayLetter(t, new Date(2023, 0, 1 + i))}
            </AppText>
          </View>
        ))}
        {monthDays(shown.year, shown.month).map((date, i) => {
          if (!date) return <View key={`e${i}`} style={styles.day} />;
          const selected = date === value;
          const off = past ? date > today : date < today;
          return (
            <Pressable
              key={date}
              onPress={() => onPick(date)}
              disabled={off}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: off }}
              accessibilityLabel={fullDate(t, date)}
              style={styles.day}>
              <View style={[styles.circle, date === today && styles.today, selected && styles.selected]}>
                <AppText variant="label" color={selected ? 'onPrimary' : 'text'} style={off && !selected ? styles.off : undefined}>
                  {Number(date.slice(8))}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  field: {
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  box: {
    ...cardSurface(colors),
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  arrow: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: {
    opacity: 0.35,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  letter: {
    width: '14.28%',
    alignItems: 'center',
  },
  day: {
    width: '14.28%',
    minHeight: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: {
    width: 42,
    height: 42,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  today: {
    borderWidth: 1,
    borderColor: colors.primary,
  },
  selected: {
    backgroundColor: colors.primary,
  },
}));
