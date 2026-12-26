import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ApiError, getErrorMessageKey } from '@/api/errors';
import { exchangeGoogle, linkGoogle, registerWithGoogle, type GoogleAnswer, type GoogleProof, type GoogleStep } from '@/api/google.api';
import { AuthScreen, type AuthScreenHandle } from '@/components/auth/AuthScreen';
import { TermsConsent } from '@/components/legal/TermsConsent';
import { AppText, Button, Input, Notice, PasswordInput } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { forgetGoogle, openGoogle, startedGoogle, type GooglePurpose } from '@/features/auth/google';
import { useDeleteAccount } from '@/features/auth/use-delete-account';
import { LEGAL_VERSION } from '@/features/legal/sections';
import { useColors } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';

type Step = GoogleStep | { next: 'delete' };

/** Google's page comes back here: logs in, or asks for the one thing that is still missing. */
export default function GoogleLoginScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const { ticket, error } = useLocalSearchParams<{ ticket?: string; error?: string }>();
  const signIn = useSessionStore((s) => s.signIn);
  const signedIn = useSessionStore((s) => s.status === 'signedIn');
  const page = useRef<AuthScreenHandle>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [proof, setProof] = useState<GoogleProof | null>(null);

  const answered = async (answer: GoogleAnswer) => {
    if (answer.next) return setStep(answer);
    await forgetGoogle();
    await page.current?.leave(async () => {
      await signIn(answer);
      // Also goes back to an invite that was opened first.
      router.replace('/');
    });
  };

  const { mutate: check, ...checking } = useMutation({
    mutationFn: async (given: string): Promise<GoogleAnswer | null> => {
      const started = await startedGoogle();
      if (!started) throw new ApiError(400, 'GOOGLE_LOGIN_EXPIRED', 'Not started on this phone');
      const mine = { ticket: given, secret: started.secret };
      setProof(mine);
      if (started.purpose === 'delete') return null;
      return exchangeGoogle(mine);
    },
    onSuccess: (answer) => (answer ? answered(answer) : setStep({ next: 'delete' })),
  });

  useEffect(() => {
    if (ticket) check(ticket);
  }, [ticket, check]);

  const again = useMutation({
    mutationFn: async () => {
      const purpose: GooglePurpose = (await startedGoogle())?.purpose ?? 'login';
      return openGoogle(purpose);
    },
  });

  const problem = !ticket
    ? t(error === 'cancelled' ? 'google.cancelled' : 'google.failed')
    : checking.error
      ? t(getErrorMessageKey(checking.error))
      : null;
  const noInternet = checking.error instanceof ApiError && checking.error.isNetworkError;

  return (
    <AuthScreen ref={page} title={t('auth.socialWith', { name: 'Google' })} subtitle={t('app.tagline')}>
      {problem ? (
        <View style={styles.form}>
          <Notice tone="warning" message={problem} />
          {again.error ? <Notice tone="danger" message={t(getErrorMessageKey(again.error))} /> : null}
          <Button
            title={t('common.tryAgain')}
            loading={again.isPending || checking.isPending}
            onPress={() => (ticket && noInternet ? check(ticket) : again.mutate())}
          />
          <Button
            title={t(signedIn ? 'common.back' : 'auth.login')}
            variant="ghost"
            onPress={() => router.replace(signedIn ? '/profile' : '/login')}
          />
        </View>
      ) : step && proof ? (
        step.next === 'register' ? (
          <NewPerson step={step} proof={proof} onDone={answered} />
        ) : step.next === 'link' ? (
          <Connect email={step.email} proof={proof} onDone={answered} />
        ) : (
          <DeleteAccount proof={proof} />
        )
      ) : (
        <View style={styles.wait} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={colors.primary} />
          <AppText align="center">{t('google.checking')}</AppText>
        </View>
      )}
    </AuthScreen>
  );
}

type StepProps = { proof: GoogleProof; onDone: (answer: GoogleAnswer) => Promise<void> | void };

/** No account yet: the name from Google can be changed, and the terms need a yes. */
function NewPerson({ step, proof, onDone }: StepProps & { step: { name: string; email: string } }) {
  const { t } = useTranslation();
  const [name, setName] = useState(step.name);
  const [agreed, setAgreed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const cleanName = name.trim().replace(/\s+/g, ' ');

  const create = useMutation({
    mutationFn: () => registerWithGoogle({ ...proof, name: cleanName, termsVersion: LEGAL_VERSION }),
    onSuccess: onDone,
  });
  const submit = () => {
    setSubmitted(true);
    if (cleanName.length >= 2 && agreed) create.mutate();
  };

  return (
    <View style={styles.form}>
      <AppText variant="titleMd">{t('google.newTitle')}</AppText>
      <Input label={t('auth.email')} value={step.email} editable={false} />
      <Input
        label={t('auth.name')}
        value={name}
        onChangeText={setName}
        placeholder={t('auth.namePlaceholder')}
        autoCapitalize="words"
        maxLength={100}
        error={submitted && cleanName.length < 2 ? t('profile.nameInvalid') : undefined}
      />
      <TermsConsent checked={agreed} onChange={setAgreed} error={submitted && !agreed} />
      {create.error ? <Notice tone="danger" message={t(getErrorMessageKey(create.error))} /> : null}
      <Button title={t('auth.createAccount')} icon="check" loading={create.isPending} onPress={submit} />
    </View>
  );
}

/** The email already has an account with a password: typed once, then Google is enough. */
function Connect({ email, proof, onDone }: StepProps & { email: string }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const link = useMutation({ mutationFn: () => linkGoogle({ ...proof, password }), onSuccess: onDone });

  return (
    <View style={styles.form}>
      <AppText variant="titleMd">{t('google.linkTitle')}</AppText>
      <AppText>{t('google.linkIntro', { email })}</AppText>
      <PasswordInput label={t('auth.password')} value={password} onChangeText={setPassword} autoComplete="current-password" />
      {link.error ? <Notice tone="danger" message={t(getErrorMessageKey(link.error))} /> : null}
      <Button title={t('auth.login')} loading={link.isPending} disabled={!password} onPress={() => link.mutate()} />
      <Button
        title={t('auth.forgotPassword')}
        variant="ghost"
        onPress={() => router.replace({ pathname: '/forgot-password', params: { email } })}
      />
    </View>
  );
}

/** From Profile, for an account without a password: Google just confirmed who it is. */
function DeleteAccount({ proof }: { proof: GoogleProof }) {
  const { t } = useTranslation();
  const { remove, confirm, confirmDialog } = useDeleteAccount();

  return (
    <View style={styles.form}>
      <AppText variant="titleMd">{t('account.delete')}</AppText>
      <AppText>{t('account.whatHappens')}</AppText>
      <View style={styles.points}>
        <AppText variant="small">• {t('account.pointShared')}</AppText>
        <AppText variant="small">• {t('account.pointAlone')}</AppText>
        <AppText variant="small">• {t('account.pointLogin')}</AppText>
      </View>
      {remove.error ? <Notice tone="danger" message={t(getErrorMessageKey(remove.error))} /> : null}
      <Button
        title={t('account.deleteForever')}
        icon="delete"
        variant="danger"
        loading={remove.isPending}
        onPress={() => confirm({ googleTicket: proof.ticket, googleSecret: proof.secret })}
      />
      <Button title={t('common.back')} variant="ghost" disabled={remove.isPending} onPress={() => router.replace('/profile')} />
      {confirmDialog}
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.md,
  },
  points: {
    gap: Spacing.xs,
  },
  wait: {
    gap: Spacing.lg,
    paddingVertical: Spacing.xl,
  },
});
