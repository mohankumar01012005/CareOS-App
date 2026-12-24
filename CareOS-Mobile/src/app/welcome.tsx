import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ZoomFromButton, type ZoomOpen } from '@/components/auth/ZoomFromButton';
import { LogoPlaying } from '@/components/brand/LogoIntro';
import { AppText, Button, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Appear } from '@/components/ui/Appear';
import { LandingHero } from '@/components/welcome/LandingImage';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { type LanguageCode } from '@/i18n';
import { useSettingsStore } from '@/store/settings-store';

/** Landing (kit screen 17): family photo blending into the page, brand + tagline, three big buttons, trust line. */
export default function WelcomeScreen() {
  // Starts when the logo leaves, so its own animation is seen.
  return useContext(LogoPlaying) ? null : <ZoomFromButton page={Landing} />;
}

function Landing({ open }: { open: ZoomOpen }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const secondaryTagline = t('welcome.taglineSecondary');

  // Photo fills the top of the screen: taller on big phones, but always leaves room for the
  // title and the three buttons so nothing needs scrolling on a normal phone.
  const heroHeight = Math.round(Math.max(220 + insets.top, Math.min(width * 1.1 + insets.top, height - 430, 520)));

  return (
    <View style={styles.root}>
      <ScrollView
        bounces={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + Spacing.lg }]}
        keyboardShouldPersistTaps="handled">
        <LandingHero alt={t('welcome.imageAlt')} height={heroHeight}>
          <View style={[styles.toggleWrap, { top: insets.top + Spacing.sm }]}>
            <LanguageToggle />
          </View>
        </LandingHero>

        <View style={styles.content}>
          <Appear from={16} delay={180} duration={450} style={styles.brand}>
            <AppText variant="display" color="primary" align="center" accessibilityRole="header">
              {t('app.name')}
            </AppText>
            <AppText variant="heading" align="center">
              {t('app.tagline')}
            </AppText>
            {secondaryTagline ? (
              <AppText color="textSecondary" align="center">
                {secondaryTagline}
              </AppText>
            ) : null}
          </Appear>

          <View style={styles.buttons}>
            <Appear from={16} delay={280} duration={450}>
              <Button title={t('auth.login')} icon="login" onPress={(e) => open('/login', e)} />
            </Appear>
            <Appear from={16} delay={350} duration={450}>
              <Button title={t('auth.createAccount')} icon="personAdd" variant="secondary" onPress={(e) => open('/register', e)} />
            </Appear>
            <Appear from={16} delay={420} duration={450}>
              <Button title={t('welcome.joinInvite')} icon="groupAdd" variant="accent" onPress={(e) => open('/invite', e)} />
            </Appear>
          </View>

          <Appear from={0} delay={560} duration={450} style={styles.footer}>
            <Icon name="verified" size={16} color="success" />
            <AppText variant="small" color="textSecondary">
              {t('welcome.trust')}
            </AppText>
          </Appear>
        </View>
      </ScrollView>
    </View>
  );
}

const OPTIONS: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'hi', label: 'हिंदी' },
];

/** EN | हिंदी switch in the top-right corner. */
function LanguageToggle() {
  const styles = useStyles();
  const { i18n } = useTranslation();
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const current = i18n.language;

  return (
    <View style={styles.toggle} accessibilityRole="radiogroup">
      {OPTIONS.map((o) => {
        const selected = current === o.code;
        return (
          <Pressable
            key={o.code}
            onPress={() => setLanguage(o.code)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            hitSlop={6}
            style={[styles.toggleOption, selected && styles.toggleSelected]}>
            <AppText variant="labelSm" color={selected ? 'onPrimary' : 'text'}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flexGrow: 1,
  },
  toggleWrap: {
    position: 'absolute',
    right: Spacing.lg,
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    // Title rises into the faded part of the photo so the two blend.
    marginTop: -Spacing.xl,
  },
  brand: {
    gap: Spacing.xs,
  },
  buttons: {
    gap: Spacing.md,
  },
  footer: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  toggle: {
    flexDirection: 'row',
    padding: Spacing.xs,
    borderRadius: Radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggleOption: {
    minHeight: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    justifyContent: 'center',
  },
  toggleSelected: {
    backgroundColor: colors.primary,
  },
}));
