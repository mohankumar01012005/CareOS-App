import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { register } from '@/api/auth.api';
import { ApiError, getErrorMessageKey } from '@/api/errors';
import { FormInput } from '@/components/form/FormInput';
import { SwitchLink } from '@/components/form/SwitchLink';
import { TermsConsent } from '@/components/legal/TermsConsent';
import { Button, Notice, OrDivider, Screen, TopBar } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { cleanPhone, registerSchema, type RegisterForm } from '@/features/auth/schemas';
import { LEGAL_VERSION } from '@/features/legal/sections';
import { usePhoneLoginAvailable } from '@/features/auth/use-phone-login';
import { useSessionStore } from '@/store/session-store';

/** Create account (kit screen 19). */
export default function RegisterScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ email?: string }>();
  const signIn = useSessionStore((s) => s.signIn);
  const phoneLogin = usePhoneLoginAvailable();
  const [agreed, setAgreed] = useState(false);
  const [showAgreeError, setShowAgreeError] = useState(false);

  const { control, handleSubmit, getValues, setError } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: params.email ?? '', phone: '', password: '' },
  });

  const mutation = useMutation({
    mutationFn: (v: RegisterForm) =>
      register({ name: v.name.trim(), email: v.email.trim(), password: v.password, phone: cleanPhone(v.phone), termsVersion: LEGAL_VERSION }),
    onSuccess: async (result) => {
      await signIn(result);
      router.replace('/');
    },
    onError: (error) => {
      // "Email already used" belongs on the email field, as in the design.
      if (error instanceof ApiError && error.code === 'USER_ALREADY_EXISTS') {
        setError('email', { message: 'auth.emailTaken' });
      }
    },
  });

  const emailTaken = mutation.error instanceof ApiError && mutation.error.code === 'USER_ALREADY_EXISTS';

  const onSubmit = () =>
    void handleSubmit((values) => {
      if (!agreed) {
        setShowAgreeError(true);
        return;
      }
      mutation.mutate(values);
    })();

  return (
    <Screen header={<TopBar title={t('auth.registerTitle')} />} gap={Spacing.md}>
      {mutation.isError && !emailTaken ? (
        <Notice tone="danger" message={t(getErrorMessageKey(mutation.error))} />
      ) : null}

      <View style={styles.form}>
        <FormInput
          control={control}
          name="name"
          label={t('auth.name')}
          placeholder={t('auth.namePlaceholder')}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
        />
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
        />
        <FormInput
          control={control}
          name="password"
          password
          label={t('auth.password')}
          placeholder={t('auth.newPasswordPlaceholder')}
          hint={t('auth.passwordHint')}
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <FormInput
          control={control}
          name="phone"
          label={t('auth.phoneOptional')}
          placeholder={t('auth.phonePlaceholder')}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          returnKeyType="done"
          onSubmitEditing={onSubmit}
        />

        <TermsConsent
          checked={agreed}
          onChange={(next) => {
            setAgreed(next);
            if (next) setShowAgreeError(false);
          }}
          error={showAgreeError}
        />

        <Button title={t('auth.createAccount')} loading={mutation.isPending} onPress={onSubmit} />
      </View>

      <OrDivider label={t('common.or')} />

      {phoneLogin ? (
        <Button title={t('phoneLogin.signUp')} icon="call" variant="secondary" onPress={() => router.push('/phone-login')} />
      ) : null}
      <Button
        title={t('auth.joinInsteadInvite')}
        icon="groupAdd"
        variant="secondary"
        onPress={() => router.push('/invite')}
      />

      <SwitchLink
        prefix={t('auth.haveAccountPrefix')}
        action={t('auth.login')}
        onPress={() => router.replace({ pathname: '/login', params: { email: getValues('email') || undefined } })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.md,
  },
});
