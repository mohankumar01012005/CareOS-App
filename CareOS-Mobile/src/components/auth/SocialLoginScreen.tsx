import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/errors';
import {
  exchangeSocial,
  linkSocial,
  registerWithSocial,
  type SocialAnswer,
  type SocialProof,
  type SocialProvider,
  type SocialStep,
} from '@/api/social.api';
import { AuthScreen, type AuthScreenHandle } from '@/components/auth/AuthScreen';
import { TermsConsent } from '@/components/legal/TermsConsent';
import { AppText, Button, Input, Notice, PasswordInput } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { forgetSocial, openSocial, SOCIAL_NAMES, socialErrorText, startedSocial, type SocialPurpose } from '@/features/auth/social';
import { useDeleteAccount } from '@/features/auth/use-delete-account';
import { LEGAL_VERSION } from '@/features/legal/sections';
import { useColors } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';

type Step = SocialStep | { next: 'delete' };

/** The page of Google or Facebook comes back here: logs in, or asks for the one thing that is still missing. */
export function SocialLoginScreen({ provider }: { provider: SocialProvider }) {
  const company = SOCIAL_NAMES[provider];
  const { t } = useTranslation();
  const colors = useColors();
  const { ticket, error } = useLocalSearchParams<{ ticket?: string; error?: string }>();
  const signIn = useSessionStore((s) => s.signIn);
  const signedIn = useSessionStore((s) => s.status === 'signedIn');
  const page = useRef<AuthScreenHandle>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [proof, setProof] = useState<SocialProof | null>(null);

  const answered = async (answer: SocialAnswer) => {
    if (answer.next) return setStep(answer);
    await forgetSocial(provider);
    await page.current?.leave(async () => {
      await signIn(answer);
      // Also goes back to an invite that was opened first.
      router.replace('/');
    });
  };

  const { mutate: check, ...checking } = useMutation({
    mutationFn: async (given: string): Promise<SocialAnswer | null> => {
      const started = await startedSocial(provider);
      if (!started) throw new ApiError(400, 'SOCIAL_LOGIN_EXPIRED', 'Not started on this phone');
      const mine = { ticket: given, secret: started.secret };
      setProof(mine);
      if (started.purpose === 'delete') return null;
      return exchangeSocial(provider, mine);
    },
    onSuccess: (answer) => (answer ? answered(answer) : setStep({ next: 'delete' })),
  });

  useEffect(() => {
    if (ticket) check(ticket);
  }, [ticket, check]);

  const again = useMutation({
    mutationFn: async () => {
      const purpose: SocialPurpose = (await startedSocial(provider))?.purpose ?? 'login';
      return openSocial(provider, purpose);
    },
  });

  const problem = !ticket
    ? t(error === 'cancelled' ? 'social.cancelled' : 'social.failed', { name: company })
    : checking.error
      ? socialErrorText(t, checking.error, provider)
      : null;
  const noInternet = checking.error instanceof ApiError && checking.error.isNetworkError;

  return (
    <AuthScreen ref={page} title={t('auth.socialWith', { name: company })} subtitle={t('app.tagline')}>
      {problem ? (
        <View style={styles.form}>
          <Notice tone="warning" message={problem} />
          {again.error ? <Notice tone="danger" message={socialErrorText(t, again.error, provider)} /> : null}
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
          <NewPerson provider={provider} step={step} proof={proof} onDone={answered} />
        ) : step.next === 'link' ? (
          <Connect provider={provider} email={step.email} proof={proof} onDone={answered} />
        ) : (
          <DeleteAccount provider={provider} proof={proof} />
        )
      ) : (
        <View style={styles.wait} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={colors.primary} />
          <AppText align="center">{t('social.checking', { name: company })}</AppText>
        </View>
      )}
    </AuthScreen>
  );
}

type StepProps = { provider: SocialProvider; proof: SocialProof; onDone: (answer: SocialAnswer) => Promise<void> | void };

/** No account yet: the name from Google or Facebook can be changed, and the terms need a yes. */
function NewPerson({ provider, step, proof, onDone }: StepProps & { step: { name: string; email: string | null } }) {
  const { t } = useTranslation();
  const [name, setName] = useState(step.name);
  const [agreed, setAgreed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const cleanName = name.trim().replace(/\s+/g, ' ');

  const create = useMutation({
    mutationFn: () => registerWithSocial(provider, { ...proof, name: cleanName, termsVersion: LEGAL_VERSION }),
    onSuccess: onDone,
  });
  const submit = () => {
    setSubmitted(true);
    if (cleanName.length >= 2 && agreed) create.mutate();
  };

  return (
    <View style={styles.form}>
      <AppText variant="titleMd">{t('social.newTitle')}</AppText>
      {step.email ? <Input label={t('auth.email')} value={step.email} editable={false} /> : null}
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
      {create.error ? <Notice tone="danger" message={socialErrorText(t, create.error, provider)} /> : null}
      <Button title={t('auth.createAccount')} icon="check" loading={create.isPending} onPress={submit} />
    </View>
  );
}

/** The email already has an account with a password: typed once, then Google or Facebook is enough. */
function Connect({ provider, email, proof, onDone }: StepProps & { email: string }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const link = useMutation({ mutationFn: () => linkSocial(provider, { ...proof, password }), onSuccess: onDone });

  return (
    <View style={styles.form}>
      <AppText variant="titleMd">{t('social.linkTitle')}</AppText>
      <AppText>{t('social.linkIntro', { email, name: SOCIAL_NAMES[provider] })}</AppText>
      <PasswordInput label={t('auth.password')} value={password} onChangeText={setPassword} autoComplete="current-password" />
      {link.error ? <Notice tone="danger" message={socialErrorText(t, link.error, provider)} /> : null}
      <Button title={t('auth.login')} loading={link.isPending} disabled={!password} onPress={() => link.mutate()} />
      <Button
        title={t('auth.forgotPassword')}
        variant="ghost"
        onPress={() => router.replace({ pathname: '/forgot-password', params: { email } })}
      />
    </View>
  );
}

/** From Profile, for an account without a password: Google or Facebook just confirmed who it is. */
function DeleteAccount({ provider, proof }: { provider: SocialProvider; proof: SocialProof }) {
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
      {remove.error ? <Notice tone="danger" message={socialErrorText(t, remove.error, provider)} /> : null}
      <Button
        title={t('account.deleteForever')}
        icon="delete"
        variant="danger"
        loading={remove.isPending}
        onPress={() => 
          confirm(
            provider === 'google'
              ? { googleTicket: proof.ticket, googleSecret: proof.secret }
              : { facebookTicket: proof.ticket, facebookSecret: proof.secret },
          )
        }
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
