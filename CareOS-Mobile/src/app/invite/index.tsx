import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { extractInviteToken } from '@/api/invitations.api';
import { AppText, Button, Icon, Input, Screen, TopBar } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

type Mode = 'link' | 'code';

/**
 * Join with invite (kit screen 20): paste the link from WhatsApp/SMS/email, or type the code.
 * Note: backend invite codes are the long code at the end of the link (not 6 digits yet).
 */
export default function EnterInviteScreen() {
  const styles = useStyles();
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

  const secondary = t('invite.headingSecondary');

  return (
    <Screen header={<TopBar title={t('invite.enterTitle')} />}>
      <View>
        <AppText variant="title">{t('invite.heading')}</AppText>
        {secondary ? <AppText color="textSecondary">{secondary}</AppText> : null}
      </View>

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
              <AppText variant="labelMd" color={selected ? 'onPrimary' : 'textSecondary'}>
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
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  segment: {
    flexDirection: 'row',
    gap: Spacing.xs,
    padding: Spacing.xs,
    backgroundColor: colors.surfaceMuted,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentOption: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSelected: {
    backgroundColor: colors.primary,
  },
  pasteButton: {
    width: TouchTarget.min,
    height: TouchTarget.min - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
