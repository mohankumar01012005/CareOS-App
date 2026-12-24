import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { AuthResult } from '@/api/auth.api';
import { getErrorMessageKey } from '@/api/errors';
import { registerWithPhone, verifyPhoneCode, type NewPhone } from '@/api/phone.api';
import { AuthScreen, type AuthScreenHandle } from '@/components/auth/AuthScreen';
import { PhoneCode } from '@/components/auth/PhoneCode';
import { TermsConsent } from '@/components/legal/TermsConsent';
import { AppText, Button, Input, Notice } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { LEGAL_VERSION } from '@/features/legal/sections';
import { useSessionStore } from '@/store/session-store';

/** Log in with a phone number: number → SMS code → logged in. A new number also asks for a name. */
export default function PhoneLoginScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ phone?: string; fixed?: string }>();
  const signIn = useSessionStore((s) => s.signIn);
  const [newPhone, setNewPhone] = useState<NewPhone | null>(null);

  const page = useRef<AuthScreenHandle>(null);

  const finish = async (result: AuthResult) => {
    await page.current?.leave(async () => {
      await signIn(result);
      // Also goes back to an invite that was opened first.
      router.replace('/');
    });
  };

  const verify = useMutation({
    mutationFn: (v: { phone: string; code: string }) => verifyPhoneCode(v.phone, v.code),
    onSuccess: (result) => (result.isNew ? setNewPhone(result) : finish(result)),
  });

  return (
    <AuthScreen ref={page} title={t('phoneLogin.title')} subtitle={t('auth.loginWelcome')}>
      {newPhone ? (
        <NameStep newPhone={newPhone} onDone={finish} />
      ) : (
        <PhoneCode
          phone={params.phone}
          fixed={params.fixed === '1'}
          intro={t('phoneLogin.intro')}
          submitLabel={t('auth.login')}
          busy={verify.isPending}
          error={verify.error}
          onSubmit={(phone, code) => verify.mutate({ phone, code })}
          onReset={verify.reset}
        />
      )}
    </AuthScreen>
  );
}

function NameStep({ newPhone, onDone }: { newPhone: NewPhone; onDone: (result: AuthResult) => Promise<void> }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const cleanName = name.trim().replace(/\s+/g, ' ');

  const create = useMutation({
    mutationFn: () => registerWithPhone({ signupToken: newPhone.signupToken, name: cleanName, termsVersion: LEGAL_VERSION }),
    onSuccess: onDone,
  });

  const submit = () => {
    setSubmitted(true);
    if (cleanName.length >= 2 && agreed) create.mutate();
  };

  return (
    <View style={styles.form}>
      <AppText variant="titleMd">{t('phoneLogin.newTitle')}</AppText>
      {newPhone.hasEmailAccount ? <Notice tone="warning" message={t('phoneLogin.maybeEmail')} /> : null}
      <Input
        label={t('auth.name')}
        value={name}
        onChangeText={setName}
        placeholder={t('auth.namePlaceholder')}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        maxLength={100}
        error={submitted && cleanName.length < 2 ? t('profile.nameInvalid') : undefined}
      />
      <TermsConsent checked={agreed} onChange={setAgreed} error={submitted && !agreed} />
      {create.error ? <Notice tone="danger" message={t(getErrorMessageKey(create.error))} /> : null}
      <Button title={t('auth.createAccount')} icon="check" loading={create.isPending} onPress={submit} />
      {/* Already has an account: log in with email, then turn on phone login in Profile. */}
      <Button
        title={t('phoneLogin.useEmail')}
        icon="email"
        variant="secondary"
        disabled={create.isPending}
        onPress={() => router.replace('/login')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.md,
  },
});
