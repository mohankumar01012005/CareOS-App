import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ApiError, getErrorMessageKey } from '@/api/errors';
import { sendPhoneCode } from '@/api/phone.api';
import { AppText, Button, Input, Notice } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { indianMobile, showMobile } from '@/features/auth/schemas';
import { useResendWait } from '@/features/auth/use-resend-wait';

type PhoneCodeProps = {
  /** Filled in for the person. */
  phone?: string;
  /** The number may not be changed (an invite, or my own number). */
  fixed?: boolean;
  intro: string;
  submitLabel: string;
  danger?: boolean;
  busy: boolean;
  /** From the last onSubmit. */
  error: unknown;
  onSubmit: (phone: string, code: string) => void;
  /** Called when a new code is asked for, to clear the old error. */
  onReset: () => void;
};

/** Phone number → SMS code. What happens with the code is up to the screen. */
export function PhoneCode({ phone, fixed, intro, submitLabel, danger, busy, error, onSubmit, onReset }: PhoneCodeProps) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState(() => (phone ? showMobile(phone) : ''));
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<'phone' | 'code' | null>(null);
  const waitSeconds = useResendWait(sentAt);

  const send = useMutation({
    mutationFn: sendPhoneCode,
    onSuccess: (_result, number) => {
      setSentTo(number);
      setSentAt(Date.now());
      setCode('');
    },
  });

  const sendTo = (number: string | null) => {
    if (!number) return setProblem('phone');
    setProblem(null);
    onReset();
    send.mutate(number);
  };

  const submit = () => {
    if (!sentTo || busy) return;
    if (!/^\d{6}$/.test(code)) return setProblem('code');
    setProblem(null);
    send.reset();
    onSubmit(sentTo, code);
  };

  if (!sentTo) {
    return (
      <View style={styles.form}>
        <AppText>{intro}</AppText>
        {send.error ? <Notice tone="danger" message={t(getErrorMessageKey(send.error))} /> : null}
        <Input
          label={t('phoneLogin.number')}
          value={typed}
          onChangeText={setTyped}
          placeholder={t('phoneLogin.numberPlaceholder')}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          maxLength={18}
          editable={!fixed}
          error={problem === 'phone' ? t('phoneLogin.numberInvalid') : undefined}
          returnKeyType="done"
          onSubmitEditing={() => sendTo(indianMobile(typed))}
        />
        <Button title={t('phoneLogin.sendCode')} loading={send.isPending} onPress={() => sendTo(indianMobile(typed))} />
      </View>
    );
  }

  const wrongCode = error instanceof ApiError && error.code === 'PHONE_CODE_INVALID';
  const otherError = send.error ?? (wrongCode ? null : error);
  const codeError = problem === 'code' ? t('validation.codeInvalid') : wrongCode ? t('errors.resetCode') : undefined;
  return (
    <View style={styles.form}>
      <Notice tone="info" message={t('phoneLogin.sent', { phone: showMobile(sentTo) })} />
      {otherError ? <Notice tone="danger" message={t(getErrorMessageKey(otherError))} /> : null}
      <Input
        label={t('phoneLogin.code')}
        value={code}
        onChangeText={(text) => setCode(text.replace(/\D/g, ''))}
        placeholder={t('forgot.codePlaceholder')}
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        error={codeError}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <Button
        title={submitLabel}
        icon={danger ? 'delete' : 'check'}
        variant={danger ? 'danger' : 'primary'}
        loading={busy}
        disabled={send.isPending}
        onPress={submit}
      />
      <Button
        title={waitSeconds > 0 ? t('forgot.resendIn', { seconds: waitSeconds }) : t('forgot.resend')}
        variant="secondary"
        loading={send.isPending}
        disabled={waitSeconds > 0 || busy}
        onPress={() => sendTo(sentTo)}
      />
      {fixed ? null : (
        <Button
          title={t('phoneLogin.changeNumber')}
          variant="ghost"
          disabled={busy || send.isPending}
          onPress={() => {
            onReset();
            setSentTo(null);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.md,
  },
});
