import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, type IconName, Screen, TopBar } from '@/components/ui';
import { Colors, Radius, Spacing, TouchTarget } from '@/constants/theme';

const TOPICS: { key: 'medicine' | 'note' | 'reading' | 'invite' | 'documents' | 'offline'; icon: IconName }[] = [
  { key: 'medicine', icon: 'medicine' },
  { key: 'note', icon: 'editNote' },
  { key: 'reading', icon: 'health' },
  { key: 'invite', icon: 'personAdd' },
  { key: 'documents', icon: 'folder' },
  { key: 'offline', icon: 'wifiOff' },
];

/** Short "how do I…" answers in simple words. Tap a question to open it. */
export default function HelpScreen() {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(TOPICS[0].key);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/more'));

  return (
    <Screen header={<TopBar title={t('help.title')} onBack={goBack} />}>
      <AppText color="textSecondary">{t('help.intro')}</AppText>
      <View style={styles.card}>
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
      </View>
      <AppText variant="small" color="textSecondary" align="center">
        {t('help.version', { version: Constants.expoConfig?.version ?? '1.0.0' })}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  q: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget.min + Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  pressed: {
    backgroundColor: Colors.surfaceMuted,
  },
  qIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primarySoft,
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
});
