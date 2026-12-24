import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, View } from 'react-native';

import { SpeakButton } from '@/components/speech/SpeakButton';
import { AppText, Button, Icon, Screen, TopBar } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Env } from '@/config/env';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { LEGAL_UPDATED, type LegalTab, legalSections, legalSpeech } from '@/features/legal/sections';
import { fullDate } from '@/utils/date-labels';

const TABS: { key: LegalTab; label: 'legal.tabTerms' | 'legal.tabPrivacy' }[] = [
  { key: 'terms', label: 'legal.tabTerms' },
  { key: 'privacy', label: 'legal.tabPrivacy' },
];

/** Terms & Privacy in simple words. Open to everyone: every role, and before creating an account. */
export default function TermsScreen() {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState<LegalTab>('terms');
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const writeToUs = () =>
    Linking.openURL(`mailto:${Env.supportEmail}`).catch(() =>
      Alert.alert(t('legal.contact'), t('legal.contactFailed', { email: Env.supportEmail })),
    );

  return (
    <Screen header={<TopBar title={t('legal.title')} onBack={goBack} />}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map(({ key, label }) => {
          const on = key === tab;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.tab, on && styles.tabOn]}>
              <Icon name={key === 'terms' ? 'documents' : 'lock'} size={20} color={on ? 'onPrimary' : 'textSecondary'} />
              <AppText variant="label" color={on ? 'onPrimary' : 'textSecondary'}>
                {t(label)}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <AppText color="textSecondary">{t(`legal.${tab}.intro`)}</AppText>
      {/* New key per tab and language: switching stops the voice instead of reading the old text. */}
      <SpeakButton key={`${tab}-${i18n.language}`} text={() => legalSpeech(t, tab)} />

      <Appear style={styles.card}>
        {legalSections(t, tab).map((s, i) => (
          <View key={s.key} style={[styles.section, i > 0 && styles.divider]}>
            <View style={styles.icon}>
              <Icon name={s.icon} size={22} color="onPrimarySoft" />
            </View>
            <View style={styles.body}>
              <AppText variant="label" accessibilityRole="header">
                {s.title}
              </AppText>
              <AppText color="textSecondary">{s.text}</AppText>
            </View>
          </View>
        ))}
      </Appear>

      {Env.supportEmail ? (
        <Button title={t('legal.contact')} icon="email" variant="secondary" onPress={() => void writeToUs()} />
      ) : null}
      <AppText variant="small" color="textSecondary" align="center">
        {t('legal.updated', { date: fullDate(t, LEGAL_UPDATED) })}
      </AppText>
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  tabs: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: Radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    gap: Spacing.xs,
    minHeight: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
  },
  tabOn: {
    backgroundColor: colors.primary,
  },
  card: {
    ...cardSurface(colors),
  },
  section: {
    flexDirection: 'row',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: Spacing.xs,
  },
}));
