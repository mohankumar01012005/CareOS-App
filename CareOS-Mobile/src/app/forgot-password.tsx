import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { requestPasswordCode, resetPassword } from '@/api/auth.api';
import { ApiError, getErrorMessageKey } from '@/api/errors';
import { FormInput } from '@/components/form/FormInput';
import { AppText, Button, Notice, Screen, TopBar } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordForm,
  type ResetPasswordForm,
} from '@/features/auth/schemas';
import { useSessionStore } from '@/store/session-store';

/** Forgot password: 1) email → 2) code from the email + new password → logged in. */
export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState<string | null>(null);
  /** When the last code was sent. Null when the user came with a code they already have. */
  const [sentAt, setSentAt] = useState<number | null>(null);

  return (
    <Screen header={<TopBar title={t('forgot.title')} />}>
      {email === null ? (
        <EmailStep
          initialEmail={params.email ?? ''}
          onNext={(value, codeSent) => {
            setSentAt(codeSent ? Date.now() : null);
            setEmail(value);
          }}
        />
      ) : (
        <CodeStep
          email={email}
          sentAt={sentAt}
          onResent={() => setSentAt(Date.now())}
          onChangeEmail={() => setEmail(null)}
        />
      )}
    </Screen>
  );
}

function EmailStep({
  initialEmail,
  onNext,
}: {
  initialEmail: string;
  onNext: (email: string, codeSent: boolean) => void;
}) {
  const { t } = useTranslation();
  const { control, handleSubmit } = useForm<ForgotPasswordForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: initialEmail },
  });

  const mutation = useMutation({
    mutationFn: (value: string) => requestPasswordCode(value),
    onSuccess: (_result, value) => onNext(value, true),
  });

  const onSend = () => void handleSubmit((values) => mutation.mutate(values.email.trim()))();
  // For people whose phone closed the app while they were reading the email.
  const onHaveCode = () => void handleSubmit((values) => onNext(values.email.trim(), false))();

  return (
    <View style={styles.form}>
      <AppText>{t('forgot.emailIntro')}</AppText>
      {mutation.isError ? <Notice tone="danger" message={t(getErrorMessageKey(mutation.error))} /> : null}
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
        returnKeyType="done"
        onSubmitEditing={onSend}
      />
      <Button title={t('forgot.sendCode')} loading={mutation.isPending} onPress={onSend} />
      <Button title={t('forgot.haveCode')} variant="ghost" disabled={mutation.isPending} onPress={onHaveCode} />
    </View>
  );
}

function CodeStep({
  email,
  sentAt,
  onResent,
  onChangeEmail,
}: {
  email: string;
  sentAt: number | null;
  onResent: () => void;
  onChangeEmail: () => void;
}) {
  const { t } = useTranslation();
  const signIn = useSessionStore((s) => s.signIn);
  const waitSeconds = useResendWait(sentAt);

  const { control, handleSubmit, setError, resetField } = useForm<ResetPasswordForm>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code: '', password: '' },
  });

  const save = useMutation({
    mutationFn: (values: ResetPasswordForm) => resetPassword({ email, ...values }),
    onSuccess: async (result) => {
      await signIn(result);
      router.replace('/');
    },
    onError: (error) => {
      if (isWrongCode(error)) setError('code', { message: getErrorMessageKey(error) });
    },
  });

  const resend = useMutation({
    mutationFn: () => requestPasswordCode(email),
    onSuccess: () => {
      save.reset();
      resetField('code');
      onResent();
    },
  });

  const onSave = () =>
    void handleSubmit((values) => {
      resend.reset();
      save.mutate(values);
    })();
  const error = resend.error ?? (isWrongCode(save.error) ? null : save.error);

  return (
    <View style={styles.form}>
      <Notice
        tone="info"
        title={sentAt ? t('forgot.sentTitle') : undefined}
        message={t(sentAt ? 'forgot.sentMessage' : 'forgot.enterCodeFor', { email })}
      />
      {error ? <Notice tone="danger" message={t(getErrorMessageKey(error))} /> : null}

      <FormInput
        control={control}
        name="code"
        label={t('forgot.code')}
        placeholder={t('forgot.codePlaceholder')}
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
      />
      <FormInput
        control={control}
        name="password"
        password
        label={t('forgot.newPassword')}
        placeholder={t('auth.newPasswordPlaceholder')}
        hint={t('auth.passwordHint')}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={onSave}
      />
      <Button title={t('forgot.save')} loading={save.isPending} disabled={resend.isPending} onPress={onSave} />

      <Button
        title={waitSeconds > 0 ? t('forgot.resendIn', { seconds: waitSeconds }) : t('forgot.resend')}
        variant="secondary"
        loading={resend.isPending}
        disabled={waitSeconds > 0 || save.isPending}
        onPress={() => resend.mutate()}
      />
      <Button
        title={t('forgot.changeEmail')}
        variant="ghost"
        disabled={save.isPending || resend.isPending}
        onPress={onChangeEmail}
      />
    </View>
  );
}

function isWrongCode(error: unknown) {
  return error instanceof ApiError && error.code === 'RESET_CODE_INVALID';
}

/** The server sends at most one code a minute, so count down before "Send again" works. */
const RESEND_WAIT_SECONDS = 60;

function useResendWait(sentAt: number | null) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (sentAt === null) return;
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() - sentAt >= RESEND_WAIT_SECONDS * 1000) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [sentAt]);

  if (sentAt === null) return 0;
  const left = RESEND_WAIT_SECONDS - Math.floor((now - sentAt) / 1000);
  return Math.min(RESEND_WAIT_SECONDS, Math.max(0, left));
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.md,
  },
});
