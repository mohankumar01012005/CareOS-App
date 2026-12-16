import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { login } from '@/api/auth.api';
import { getErrorMessageKey } from '@/api/errors';
import { FormInput } from '@/components/form/FormInput';
import { SwitchLink } from '@/components/form/SwitchLink';
import { AppText, Button, OrDivider, Screen, Toast, TopBar } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { loginSchema, type LoginForm } from '@/features/auth/schemas';
import { useSessionStore } from '@/store/session-store';

/** Log in (kit screen 18). */
export default function LoginScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ email?: string }>();
  const signIn = useSessionStore((s) => s.signIn);
  const [showForgot, setShowForgot] = useState(false);

  const { control, handleSubmit, setError, getValues } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: params.email ?? '', password: '' },
  });

  const mutation = useMutation({
    mutationFn: (values: LoginForm) => login(values.email.trim(), values.password),
    onSuccess: async (result) => {
      await signIn(result);
      router.replace('/');
    },
    // Friendly message right under the password field (red border + icon), as in the design.
    onError: (error) => setError('password', { message: getErrorMessageKey(error) }),
  });

  const onSubmit = () => void handleSubmit((values) => mutation.mutate(values))();

  return (
    <Screen header={<TopBar title={t('auth.loginTitle')} />}>
      <View style={styles.form}>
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
            onPress={() => setShowForgot(true)}
            accessibilityRole="button"
            hitSlop={6}
            style={styles.forgot}>
            <AppText variant="labelMd" color="primary">
              {t('auth.forgotPassword')}
            </AppText>
          </Pressable>
        </View>

        <Button title={t('auth.login')} loading={mutation.isPending} onPress={onSubmit} />
      </View>

      <OrDivider label={t('common.or')} />

      <Button title={t('welcome.joinInvite')} icon="groupAdd" variant="secondary" onPress={() => router.push('/invite')} />

      <SwitchLink
        prefix={t('auth.newHere')}
        action={t('auth.createAccount')}
        onPress={() => router.replace({ pathname: '/register', params: { email: getValues('email') || undefined } })}
      />

      <Toast
        visible={showForgot}
        message={t('auth.forgotComingSoon')}
        okLabel={t('common.ok')}
        onClose={() => setShowForgot(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.md,
  },
  forgotRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  forgot: {
    minHeight: 36,
    justifyContent: 'center',
  },
});
