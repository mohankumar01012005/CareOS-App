import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ApiError } from '@/api/errors';
import type { SocialProvider } from '@/api/social.api';
import { AppText, Notice, OrDivider } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { LogoColors, Radius, Spacing } from '@/constants/theme';
import { openSocial, SOCIAL_NAMES, socialErrorText } from '@/features/auth/social';
import { makeStyles, useColors } from '@/hooks/use-theme';

const NAMES = ['Facebook', 'Google', 'Apple'] as const;
type Name = (typeof NAMES)[number];

const PROVIDERS: Partial<Record<Name, SocialProvider>> = { Facebook: 'facebook', Google: 'google' };

/** This server has no such login (yet). Older servers do not know the address at all. */
const notReady = (error: unknown) => error instanceof ApiError && (error.code.endsWith('_NOT_CONFIGURED') || error.status === 404);

/** "or" + Facebook, Google, Apple. Apple only says that it is coming, and so does one that the server has no settings for. */
export function SocialButtons() {
  const styles = useStyles();
  const { t } = useTranslation();
  const colors = useColors();
  const login = useMutation({ mutationFn: (provider: SocialProvider) => openSocial(provider, 'login') });
  const [asked, setAsked] = useState<Name | null>(null);
  const press = (name: Name) => {
    const provider = Platform.OS === 'web' ? undefined : PROVIDERS[name];
    setAsked(provider ? null : name);
    if (provider) login.mutate(provider);
  };
  const tried = login.variables;
  const soon = asked ?? (tried && notReady(login.error) ? SOCIAL_NAMES[tried] : null);

  return (
    <View style={styles.box}>
      <OrDivider label={t('common.or')} />
      <View style={styles.row}>
        {NAMES.map((name) => (
          <Pressable
            key={name}
            onPress={() => press(name)}
            disabled={login.isPending}
            accessibilityRole="button"
            accessibilityLabel={t('auth.socialWith', { name })}
            style={styles.button}>
            {login.isPending && PROVIDERS[name] === tried ? <ActivityIndicator color={colors.primary} /> : <Logo name={name} />}
          </Pressable>
        ))}
      </View>
      {login.error && tried && !soon ? <Notice tone="danger" message={socialErrorText(t, login.error, tried)} /> : null}
      {soon ? (
        <Appear key={soon} from={-4} delay={0} accessibilityLiveRegion="polite">
          <AppText variant="small" color="textSecondary" align="center">
            {t('auth.socialSoon', { name: soon })}
          </AppText>
        </Appear>
      ) : null}
    </View>
  );
}

function Logo({ name }: { name: Name }) {
  const colors = useColors();
  if (name === 'Google') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path fill={LogoColors.googleBlue} d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
        <Path fill={LogoColors.googleGreen} d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <Path fill={LogoColors.googleYellow} d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z" />
        <Path fill={LogoColors.googleRed} d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
      </Svg>
    );
  }
  return name === 'Facebook' ? (
    <Svg width={26} height={26} viewBox="0 0 24 24">
      <Path fill={LogoColors.facebook} d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.25h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z" />
    </Svg>
  ) : (
    <Svg width={26} height={26} viewBox="0 0 24 24">
      <Path fill={colors.text} d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
    </Svg>
  );
}

const useStyles = makeStyles((colors) => ({
  box: {
    gap: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.xl,
  },
  button: {
    width: 52,
    height: 52,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    boxShadow: '0 4px 14px rgba(31, 42, 46, 0.09)',
  },
}));
