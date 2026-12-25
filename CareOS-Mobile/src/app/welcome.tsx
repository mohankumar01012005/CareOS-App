import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ZoomFromButton, type ZoomOpen } from '@/components/auth/ZoomFromButton';
import { LogoPlaying } from '@/components/brand/LogoIntro';
import { AppText, Button, Icon } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { LandingHero } from '@/components/welcome/LandingImage';
import { LanguageMenu } from '@/components/welcome/LanguageMenu';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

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

  // Photo fills the top of the screen: taller on big phones, but always leaves room for the
  // title and the three buttons so nothing needs scrolling on a normal phone.
  const heroHeight = Math.round(Math.max(220 + insets.top, Math.min(width * 1.1 + insets.top, height - 430, 520)));

  return (
    <View style={styles.root}>
      <ScrollView
        bounces={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + Spacing.lg }]}
        keyboardShouldPersistTaps="handled">
        <LandingHero alt={t('welcome.imageAlt')} height={heroHeight} />

        <View style={styles.content}>
          <Appear from={16} delay={180} duration={450} style={styles.brand}>
            <AppText variant="display" color="primary" align="center" accessibilityRole="header">
              {t('app.name')}
            </AppText>
            <AppText variant="heading" align="center">
              {t('app.tagline')}
            </AppText>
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
      <LanguageMenu top={insets.top + Spacing.sm} />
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
}));
