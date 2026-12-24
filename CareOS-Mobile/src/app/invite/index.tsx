import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { extractInviteToken } from '@/api/invitations.api';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { AppText, Button, Icon, Input } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { AuthColors, Radius, Spacing, TouchTarget } from '@/constants/theme';

type Mode = 'link' | 'code';

/**
 * Join with invite (kit screen 20): paste the link from WhatsApp/SMS/email, or type the code.
 * Note: backend invite codes are the long code at the end of the link (not 6 digits yet).
 */
export default function EnterInviteScreen() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('link');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | undefined>();

  const update = (v: string) => {
    setText(v);
    setError(undefined);
  };

  const paste = async () => {
    const value = await Clipboard.getStringAsync();
    if (value) update(value);
  };

  const onContinue = () => {
    const token = extractInviteToken(text);
    if (!token) {
      setError(t('invite.codeInvalid'));
      return;
    }
    router.push({ pathname: '/invite/[token]', params: { token } });
  };

  return (
    <AuthScreen title={t('invite.enterTitle')} subtitle={t('invite.welcome')}>
      <View style={styles.segment} accessibilityRole="tablist">
        {(['link', 'code'] as const).map((m) => {
          const selected = mode === m;
          return (
            <Pressable
              key={m}
              onPress={() => {
                setMode(m);
                setError(undefined);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[styles.segmentOption, selected && styles.segmentSelected]}>
              <AppText variant="labelMd" color={selected ? 'onAccent' : 'textSecondary'}>
                {m === 'link' ? t('invite.tabLink') : t('invite.tabCode')}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {mode === 'link' ? (
        <Input
          label={t('invite.linkLabel')}
          placeholder={t('invite.linkPlaceholder')}
          hint={t('invite.linkHint')}
          value={text}
          onChangeText={update}
          error={error}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="done"
          onSubmitEditing={onContinue}
          trailing={
            <Pressable
              onPress={paste}
              accessibilityRole="button"
              accessibilityLabel={t('invite.paste')}
              style={styles.pasteButton}>
              <Icon name="paste" size={22} color="primary" />
            </Pressable>
          }
        />
      ) : (
        <Input
          label={t('invite.codeLabel')}
          placeholder={t('invite.codePlaceholder')}
          hint={t('invite.codeHint')}
          value={text}
          onChangeText={update}
          error={error}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={onContinue}
        />
      )}

      <Button title={t('invite.check')} icon="check" onPress={onContinue} />

      <AppText variant="small" color="textSecondary" align="center">
        {t('invite.validFor')}
      </AppText>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    gap: Spacing.xs,
    padding: Spacing.xs,
    backgroundColor: AuthColors.surfaceMuted,
    borderRadius: Radius.pill,
  },
  segmentOption: {
    flex: 1,
    minHeight: TouchTarget.min,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSelected: {
    backgroundColor: AuthColors.accent,
  },
  pasteButton: {
    width: TouchTarget.min,
    height: TouchTarget.min - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
