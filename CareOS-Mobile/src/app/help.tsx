import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { AppText, AppVersion, Icon, type IconName, Screen, TopBar } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

const TOPICS: { key: 'medicine' | 'note' | 'reading' | 'invite' | 'documents' | 'offline' | 'widget'; icon: IconName }[] = [
  { key: 'medicine', icon: 'medicine' },
  { key: 'note', icon: 'editNote' },
  { key: 'reading', icon: 'health' },
  { key: 'invite', icon: 'personAdd' },
  { key: 'documents', icon: 'folder' },
  { key: 'offline', icon: 'wifiOff' },
  ...(Platform.OS === 'android' ? [{ key: 'widget' as const, icon: 'home' as const }] : []),
];

/** Short "how do I…" answers in simple words. Tap a question to open it. */
export default function HelpScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(TOPICS[0].key);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/more'));

  return (
    <Screen header={<TopBar title={t('help.title')} onBack={goBack} />}>
      <AppText color="textSecondary">{t('help.intro')}</AppText>
      <Appear style={styles.card}>
        {TOPICS.map(({ key, icon }, i) => {
          const on = open === key;
          return (
            <View key={key} style={i > 0 && styles.divider}>
              <Pressable
                onPress={() => setOpen(on ? null : key)}
                accessibilityRole="button"
                accessibilityState={{ expanded: on }}
                style={({ pressed }) => [styles.q, pressed && styles.pressed]}>
                <View style={styles.qIcon}>
                  <Icon name={icon} size={22} color="onPrimarySoft" />
                </View>
                <AppText variant="label" style={styles.flex}>
                  {t(`help.q.${key}`)}
                </AppText>
                <Icon name={on ? 'remove' : 'add'} size={22} color="textSecondary" />
              </Pressable>
              {on ? (
                <AppText style={styles.a} color="textSecondary">
                  {t(`help.a.${key}`)}
                </AppText>
              ) : null}
            </View>
          );
        })}
      </Appear>
      <AppVersion />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    ...cardSurface(colors),
    overflow: 'hidden',
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  q: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget.min + Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  qIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  a: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    paddingLeft: Spacing.lg + 40 + Spacing.md,
  },
  flex: {
    flex: 1,
  },
}));
