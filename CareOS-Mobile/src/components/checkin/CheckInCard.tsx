import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { FEELINGS } from '@/api/checkin.api';
import { AppText, Icon, Notice } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { FEELING_ICON, latestToday } from '@/features/checkin/checkin';
import { useCheckIns, useTell } from '@/features/checkin/use-checkin';
import { makeStyles } from '@/hooks/use-theme';
import { TEXT_SCALE, useSettingsStore } from '@/store/settings-store';
import { formatTimeOfDay } from '@/utils/time';

const REQUESTS = FEELINGS.filter((f) => f !== 'OK');

/** Only on the patient's own phone: one tap tells the whole family how they are. `large` = Simple Mode. On its own `page` there is no "See all". */
export function CheckInCard({ circleId, large = false, page = false }: { circleId: string; large?: boolean; page?: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { width, fontScale } = useWindowDimensions();
  const bigText = fontScale * TEXT_SCALE[useSettingsStore((s) => s.textSize)] > 1.15;
  const oneInRow = bigText || width < 340;
  const { data } = useCheckIns(circleId);
  const { tell, error } = useTell(circleId);
  const last = latestToday(data);
  const isOk = last?.feeling === 'OK';
  const time = formatTimeOfDay(last?.at) ?? '';
  const okText = t('checkin.feelings.OK');
  const told = last && !last.waiting;
  const said = last && last.feeling !== 'OK' ? `${t(`checkin.feelings.${last.feeling}`)}. ${t('checkin.sosHint')}` : okText;

  return (
    <Appear style={styles.card}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <AppText variant={large ? 'display' : 'titleMd'} accessibilityRole="header">
            {t('checkin.ask')}
          </AppText>
          <AppText variant={large ? 'heading' : 'small'} color="textSecondary">
            {t('checkin.help')}
          </AppText>
        </View>
        {large || page ? null : (
          <Pressable onPress={() => router.push('/checkin')} accessibilityRole="link" style={styles.link} hitSlop={8} testID="checkin-all">
            <AppText variant="labelMd" color="primary">
              {t('today.seeAll')}
            </AppText>
          </Pressable>
        )}
      </View>

      <Pressable
        testID="checkin-ok"
        disabled={isOk}
        onPress={() => void tell('OK')}
        accessibilityRole="button"
        accessibilityLabel={okText}
        accessibilityState={{ selected: isOk }}
        style={({ pressed }) => [styles.ok, large && styles.okLarge, isOk && styles.okDone, pressed && styles.okPressed]}>
        <Icon name={isOk ? 'check' : 'thumbUp'} size={large ? 44 : 34} color={isOk ? 'onSuccessSoft' : 'onPrimary'} />
        <AppText variant={large ? 'display' : 'title'} color={isOk ? 'onSuccessSoft' : 'onPrimary'} style={styles.shrink}>
          {okText}
        </AppText>
      </Pressable>

      {error ? (
        <Notice tone="danger" message={t(error)} />
      ) : large && last ? (
        // Notice has small words
        <View style={[styles.told, told ? styles.good : styles.chosen]} accessible accessibilityLiveRegion="polite">
          <AppText variant="heading" color={told ? 'onSuccessSoft' : 'onWarningSoft'}>
            {told ? t('checkin.told', { time }) : t('checkin.notSent')}
          </AppText>
          {told && !isOk ? <AppText color="onSuccessSoft">{said}</AppText> : null}
        </View>
      ) : last?.waiting ? (
        <Notice tone="warning" icon="offline" message={t('checkin.notSent')} />
      ) : last ? (
        <Notice tone="success" title={t('checkin.told', { time })} message={said} />
      ) : null}

      <View style={styles.wrap}>
        {REQUESTS.map((feeling) => {
          const chosen = last?.feeling === feeling;
          return (
            <Pressable
              key={feeling}
              onPress={() => void tell(feeling)}
              accessibilityLabel={t(`checkin.feelings.${feeling}`)}
              accessibilityRole="button"
              accessibilityState={{ selected: chosen }}
              style={({ pressed }) => [styles.tile, { flexBasis: oneInRow ? '100%' : '45%' }, large && !oneInRow && styles.tileLarge, chosen && styles.chosen, pressed && styles.pressed]}>
              <Icon name={chosen ? 'check' : FEELING_ICON[feeling]} size={large ? 36 : 26} color="onWarningSoft" />
              <AppText variant={large ? 'heading' : 'label'} align={large && !oneInRow ? 'center' : undefined} style={large && !oneInRow ? undefined : styles.flex}>
                {t(`checkin.feelings.${feeling}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </Appear>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  card: { ...cardSurface(colors), padding: Spacing.lg, gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  link: { minHeight: TouchTarget.min, justifyContent: 'center', paddingHorizontal: Spacing.xs },
  ok: {
    minHeight: 80,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: colors.primary,
  },
  okLarge: { minHeight: 112 },
  okPressed: { backgroundColor: colors.primaryPressed },
  okDone: { backgroundColor: colors.successSoft },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  tile: {
    flexGrow: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  // Icon above the words, so big words still fit two in a row
  tileLarge: { flexDirection: 'column', justifyContent: 'center', minHeight: 112, padding: Spacing.sm },
  told: { gap: Spacing.xs, padding: Spacing.md, borderRadius: Radius.md, borderWidth: 1 },
  chosen: { backgroundColor: colors.warningSoft, borderColor: colors.warningBorder },
  good: { backgroundColor: colors.successSoft, borderColor: colors.successBorder },
  pressed: { backgroundColor: colors.surfaceMuted },
}));
