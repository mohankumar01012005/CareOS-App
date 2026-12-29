import { router } from 'expo-router';
import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import type { RoutineDay, RoutineInput } from '@/api/routine.api';
import { AppText, Icon } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { countOf, mealAt, mealDone, mealsOf, routineIcon, routineLabel, sleepNext, sleepOf } from '@/features/routine/routine';
import { useMark, useRoutineDay } from '@/features/routine/use-routine';
import { makeStyles } from '@/hooks/use-theme';
import { TEXT_SCALE, useSettingsStore } from '@/store/settings-store';
import { formatTimeOfDay } from '@/utils/time';

/** Five buttons: the meal of this time of the day, water, sleep, toilet, walk. One tap saves. `slim`: all in one row. `below`: shown under the row of that button. */
function RoutineButtons({ day, large, slim, below, onMark, onDone }: { day?: RoutineDay; large?: boolean; slim?: boolean; below?: { kind?: RoutineInput['kind']; line: ReactNode }; onMark: (m: Omit<RoutineInput, 'date'>) => void; onDone: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { width, fontScale } = useWindowDimensions();
  const bigText = fontScale * TEXT_SCALE[useSettingsStore((s) => s.textSize)] > 1.15;
  // Five in a row need room for the words
  const perRow = large ? 1 : slim && !bigText && width >= 350 ? 5 : bigText && !slim ? 2 : 3;
  const now = new Date();
  const meal = mealAt(now);
  const eaten = mealDone(day, meal);
  const sleep = sleepOf(day, now.getTime());
  const glasses = countOf(day, 'WATER');
  const goal = day?.plan.waterGoal;
  const count = (kind: 'TOILET' | 'WALK') => t('routine.todayCount', { n: countOf(day, kind) });

  const buttons: { mark: Omit<RoutineInput, 'date'>; state: string; short: string; done?: boolean }[] = [
    { mark: { kind: 'MEAL', what: meal }, state: eaten ? `${formatTimeOfDay(eaten.at)} ✓` : t('routine.notYet'), short: (eaten && formatTimeOfDay(eaten.at)) || '', done: !!eaten && meal !== 'SNACK' },
    { mark: { kind: 'WATER', what: null }, state: goal ? t('routine.glassesOf', { n: glasses, goal }) : t('routine.glasses', { n: glasses }), short: goal ? `${glasses}/${goal}` : String(glasses) },
    {
      mark: { kind: 'SLEEP', what: sleepNext(day, now) },
      state: sleep.since
        ? t('routine.asleepSince', { time: formatTimeOfDay(sleep.since.toISOString()) })
        : sleep.minutes
          ? t('routine.slept', { h: Math.floor(sleep.minutes / 60), m: sleep.minutes % 60 })
          : t('routine.notYet'),
      short: (sleep.since && formatTimeOfDay(sleep.since.toISOString())) || '',
    },
    { mark: { kind: 'TOILET', what: null }, state: count('TOILET'), short: String(countOf(day, 'TOILET')) },
    { mark: { kind: 'WALK', what: null }, state: count('WALK'), short: String(countOf(day, 'WALK')) },
  ];
  const rows = Array.from({ length: Math.ceil(buttons.length / perRow) }, (_, i) => buttons.slice(i * perRow, (i + 1) * perRow));

  return rows.map((row, i) => (
    <Fragment key={i}>
      <View style={styles.row}>
        {row.map(({ mark, state, short, done }) => {
          const label = routineLabel(t, mark);
          return (
            <Pressable
              key={mark.kind}
              onPress={() => (done ? onDone() : onMark(mark))}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${state}`}
              style={({ pressed }) => [styles.tile, slim && styles.tileSlim, large && styles.tileLarge, done && styles.done, pressed && styles.pressed]}>
              <View style={[styles.icon, slim && styles.iconSlim, large && styles.iconLarge]}>
                <Icon name={done ? 'check' : routineIcon(mark)} size={large ? 36 : slim ? 22 : 26} color={done ? 'onSuccessSoft' : 'onPrimarySoft'} />
              </View>
              <View style={large ? styles.flex : styles.text}>
                <AppText variant={large ? 'title' : slim ? 'labelSm' : 'labelMd'} align={large ? undefined : 'center'} {...(slim && { numberOfLines: 2, adjustsFontSizeToFit: true, minimumFontScale: 0.8 })}>
                  {label}
                </AppText>
                {slim && !short ? null : (
                  <AppText variant={large ? 'heading' : slim ? 'labelSm' : 'small'} align={large ? undefined : 'center'} color="textSecondary">
                    {slim ? short : state}
                  </AppText>
                )}
              </View>
            </Pressable>
          );
        })}
        {Array.from({ length: perRow - row.length }, (_, k) => (
          <View key={k} style={styles.filler} />
        ))}
      </View>
      {row.some(({ mark }) => mark.kind === below?.kind) ? below?.line : null}
    </Fragment>
  ));
}

/** The buttons with "Water: marked ✓ — Undo" below. `large` = Simple Mode. On its own page there is no "See all". */
export function RoutineCard({ circleId, large = false, page = false }: { circleId: string; large?: boolean; page?: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { data: day } = useRoutineDay(circleId);
  const { mark, kind, message, failed, undo } = useMark(circleId);
  const open = () => router.push('/routine');
  const line = message ? (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <AppText variant={large ? 'heading' : 'label'} color={failed ? 'danger' : 'success'} style={styles.flex}>
        {message}
      </AppText>
      {undo ? (
        <Pressable onPress={() => void undo()} accessibilityRole="button" style={styles.link}>
          <AppText variant={large ? 'heading' : 'label'} color="primary">
            {t('common.undo')}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  ) : null;

  return (
    <Appear style={styles.card}>
      <View style={styles.row}>
        <Icon name="meals" size={large ? 36 : 24} color="primary" />
        <View style={styles.flex}>
          <AppText variant={large ? 'display' : 'titleMd'} accessibilityRole="header">
            {t('routine.title')}
          </AppText>
          <AppText variant={large ? 'heading' : 'small'} color="textSecondary">
            {t('routine.help')}
          </AppText>
        </View>
        {page || large ? null : (
          <Pressable onPress={open} accessibilityRole="link" style={styles.link} hitSlop={8}>
            <AppText variant="labelMd" color="primary">
              {t('today.seeAll')}
            </AppText>
          </Pressable>
        )}
      </View>
      {/* Simple Mode: right under the tapped button, the end of the card can be off the screen */}
      <RoutineButtons day={day} large={large} below={large ? { kind, line } : undefined} onMark={(m) => void mark(m)} onDone={page || large ? () => {} : open} />
      {large ? null : line}
    </Appear>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  card: { ...cardSurface(colors), padding: Spacing.lg, gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  link: { minHeight: TouchTarget.min, justifyContent: 'center', paddingHorizontal: Spacing.xs },
  tile: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  // As wide as a tile
  filler: { flex: 1, paddingHorizontal: Spacing.xs, borderWidth: 1, borderColor: 'transparent' },
  tileSlim: { paddingVertical: Spacing.xs, paddingHorizontal: 2, gap: 2, borderColor: 'transparent' },
  tileLarge: { flexDirection: 'row', gap: Spacing.md, padding: Spacing.lg },
  done: { backgroundColor: colors.successSoft, borderColor: colors.successSoft },
  pressed: { backgroundColor: colors.surfaceMuted },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  iconSlim: { width: 40, height: 40, borderRadius: 20 },
  iconLarge: { width: 64, height: 64, borderRadius: 32 },
  text: { alignItems: 'center' },
  slim: { paddingVertical: Spacing.sm, paddingHorizontal: Spacing.sm, gap: 0 },
  slimHead: { paddingLeft: Spacing.xs, minHeight: TouchTarget.min },
}));

/** All five in one slim row, for people who mark often. "Marked ✓ — Undo" takes the place of the title, so nothing jumps. */
export function RoutineStrip({ circleId }: { circleId: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { data: day } = useRoutineDay(circleId);
  const { mark, message, failed, undo } = useMark(circleId);
  const open = () => router.push('/routine');

  return (
    <Appear style={[styles.card, styles.slim]}>
      <View style={[styles.row, styles.slimHead]} accessibilityLiveRegion="polite">
        <AppText variant="label" color={message ? (failed ? 'danger' : 'success') : 'text'} style={styles.flex}>
          {message ?? t('routine.title')}
        </AppText>
        <Pressable onPress={undo ? () => void undo() : open} accessibilityRole={undo ? 'button' : 'link'} style={styles.link} testID="routine-all">
          <AppText variant="labelMd" color="primary">
            {t(undo ? 'common.undo' : 'today.seeAll')}
          </AppText>
        </Pressable>
      </View>
      <RoutineButtons day={day} slim onMark={(m) => void mark(m)} onDone={open} />
    </Appear>
  );
}

/** One line for family far away: "Lunch ✓ • Water 3 • Walk ✓". A tap opens the page, where they can mark too. */
export function RoutineSummary({ circleId }: { circleId: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { data: day } = useRoutineDay(circleId);
  const sleep = sleepOf(day, new Date().getTime());
  const count = (kind: 'WATER' | 'TOILET') => (countOf(day, kind) ? `${t(`routine.kinds.${kind}`)} ${countOf(day, kind)}` : null);
  const line = [
    ...mealsOf(day).map(({ meal, entry }) => entry && `${t(`routine.meals.${meal}`)} ✓`),
    count('WATER'),
    countOf(day, 'WALK') ? `${t('routine.kinds.WALK')} ✓` : null,
    sleep.since
      ? t('routine.asleepSince', { time: formatTimeOfDay(sleep.since.toISOString()) })
      : sleep.minutes
        ? t('routine.slept', { h: Math.floor(sleep.minutes / 60), m: sleep.minutes % 60 })
        : countOf(day, 'SLEEP')
          ? `${t('routine.wokeUp')} ✓`
          : null,
    count('TOILET'),
  ]
    .filter(Boolean)
    .join(' • ');
  // Without the day we do not know, so we do not say "nothing marked".
  const text = line || t(day ? 'routine.emptyTitle' : 'today.seeAll');

  return (
    <Pressable appear onPress={() => router.push('/routine')} accessibilityRole="button" accessibilityLabel={`${t('routine.title')}: ${text}`} style={({ pressed }) => [styles.card, styles.row, pressed && styles.pressed]}>
      <Icon name="meals" size={24} color="primary" />
      <View style={styles.flex}>
        <AppText variant="label">{t('routine.title')}</AppText>
        <AppText variant="small" color="textSecondary">
          {text}
        </AppText>
      </View>
      <Icon name="chevronRight" size={24} color="textSecondary" />
    </Pressable>
  );
}
