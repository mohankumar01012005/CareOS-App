import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { login } from '@/api/auth.api';
import { getErrorMessageKey } from '@/api/errors';
import { AuthScreen, type AuthScreenHandle } from '@/components/auth/AuthScreen';
import { SocialButtons } from '@/components/auth/SocialButtons';
import { FormInput } from '@/components/form/FormInput';
import { SwitchLink } from '@/components/form/SwitchLink';
import { AppText, Button } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { TouchTarget } from '@/constants/theme';
import { loginSchema, type LoginForm } from '@/features/auth/schemas';
import { usePhoneLoginAvailable } from '@/features/auth/use-phone-login';
import { useSessionStore } from '@/store/session-store';

/** Log in (kit screen 18). */
export default function LoginScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ email?: string }>();
  const signIn = useSessionStore((s) => s.signIn);
  const page = useRef<AuthScreenHandle>(null);
  const phoneLogin = usePhoneLoginAvailable();

  const { control, handleSubmit, setError, getValues } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: params.email ?? '', password: '' },
  });

  const mutation = useMutation({
    mutationFn: (values: LoginForm) => login(values.email.trim(), values.password),
    onSuccess: async (result) => {
      await page.current?.leave(async () => {
        await signIn(result);
        router.replace('/');
      });
    },
    // Friendly message right under the password field (red border + icon), as in the design.
    onError: (error) => setError('password', { message: getErrorMessageKey(error) }),
  });

  const onSubmit = () => void handleSubmit((values) => mutation.mutate(values))();

  return (
    <AuthScreen
      ref={page}
      title={t('auth.loginTitle')}
      subtitle={t('auth.loginWelcome')}
      bottom={
        <SwitchLink
          prefix={t('auth.newHere')}
          action={t('auth.createAccount')}
          onPress={() => router.replace({ pathname: '/register', params: { email: getValues('email') || undefined } })}
        />
      }>
        <FormInput
          control={control}
          name="email"
          label={t('auth.email')}
          placeholder={t('auth.emailPlaceholder')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
        />
        <FormInput
          control={control}
          name="password"
          password
          label={t('auth.password')}
          placeholder={t('auth.passwordPlaceholder')}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="done"
          onSubmitEditing={onSubmit}
        />

        <View style={styles.forgotRow}>
          <Pressable
            onPress={() =>
              router.push({ pathname: '/forgot-password', params: { email: getValues('email') || undefined } })
            }
            accessibilityRole="button"
            hitSlop={6}
            style={styles.forgot}>
            <AppText variant="labelMd" color="primary">
              {t('auth.forgotPassword')}
            </AppText>
          </Pressable>
        </View>

        <Button title={t('auth.login')} loading={mutation.isPending} onPress={onSubmit} />
      <SocialButtons />

      {phoneLogin ? (
        <Button title={t('phoneLogin.title')} icon="call" variant="secondary" onPress={() => router.push('/phone-login')} />
      ) : null}
      <Button title={t('welcome.joinInvite')} icon="groupAdd" variant="ghost" onPress={() => router.push('/invite')} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  forgotRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  forgot: {
    minHeight: TouchTarget.min,
    justifyContent: 'center',
  },
});
