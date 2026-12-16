import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ApiError, getErrorMessageKey } from '@/api/errors';
import { acceptAndRegister, acceptInvitation, extractInviteToken, getInvitation } from '@/api/invitations.api';
import { RoleBadge } from '@/components/circle/RoleBadge';
import { FormInput } from '@/components/form/FormInput';
import { AppText, Button, ErrorState, Input, LoadingState, Notice, Screen, TopBar } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { cleanPhone, inviteRegisterSchema, type InviteRegisterForm } from '@/features/auth/schemas';
import { circleKeys } from '@/features/circles/use-circles';
import { useSessionStore } from '@/store/session-store';

/**
 * Opened from a link (careosmobile://invite/<token>) or after entering a code.
 * Shows who invited you, then lets you join — logging in or creating an account if needed.
 */
export default function InviteScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ token: string }>();
  const token = extractInviteToken(params.token ?? '');
  const queryClient = useQueryClient();

  const status = useSessionStore((s) => s.status);
  const user = useSessionStore((s) => s.user);
  const pendingInvite = useSessionStore((s) => s.pendingInviteToken);
  const { signIn, signOut, setActiveCircle, setPendingInvite } = useSessionStore.getState();
  const signedIn = status === 'signedIn';

  const [mode, setMode] = useState<'choose' | 'register'>('choose');

  // The saved "finish this invite after login" is used up once we're back here logged in.
  useEffect(() => {
    if (signedIn && pendingInvite) setPendingInvite(null);
  }, [signedIn, pendingInvite, setPendingInvite]);

  const invite = useQuery({
    queryKey: ['invitation', token],
    queryFn: () => getInvitation(token!),
    enabled: !!token,
    staleTime: 0,
    gcTime: 0,
    networkMode: 'always',
  });

  const openCircle = async (circleId: string | null) => {
    await queryClient.invalidateQueries({ queryKey: circleKeys.all });
    if (circleId) setActiveCircle(String(circleId));
    router.replace('/home');
  };

  const accept = useMutation({
    mutationFn: () => acceptInvitation(token!),
    onSuccess: (res) => openCircle(res.careCircleId),
  });

  const registerForm = useForm<InviteRegisterForm>({
    resolver: zodResolver(inviteRegisterSchema),
    defaultValues: { name: '', phone: '', password: '' },
  });

  const register = useMutation({
    mutationFn: (v: InviteRegisterForm) =>
      acceptAndRegister(token!, { name: v.name.trim(), password: v.password, phone: cleanPhone(v.phone) }),
    onSuccess: async (res) => {
      await signIn(res);
      await openCircle(res.careCircleId);
    },
  });

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!token) {
    return (
      <Screen header={<TopBar title={t('invite.enterTitle')} onBack={goBack} />}>
        <ErrorState message={t('invite.codeInvalid')} />
        <Button title={t('invite.enterTitle')} variant="secondary" onPress={() => router.replace('/invite')} />
      </Screen>
    );
  }

  if (invite.isPending) {
    return (
      <Screen header={<TopBar title={t('invite.enterTitle')} onBack={goBack} />}>
        <LoadingState message={t('invite.checking')} />
      </Screen>
    );
  }

  if (invite.isError) {
    return (
      <Screen header={<TopBar title={t('invite.enterTitle')} onBack={goBack} />}>
        <Notice tone="danger" message={t(getErrorMessageKey(invite.error))} />
        {invite.error instanceof ApiError && invite.error.isNetworkError ? (
          <Button title={t('common.tryAgain')} icon="refresh" variant="secondary" loading={invite.isFetching} onPress={() => invite.refetch()} />
        ) : (
          <Button title={t('invite.enterTitle')} icon="groupAdd" variant="secondary" onPress={() => router.replace('/invite')} />
        )}
      </Screen>
    );
  }

  const data = invite.data;
  const emailMatches = !!user && user.email.toLowerCase() === data.email.toLowerCase();
  const alreadyMember = accept.error instanceof ApiError && accept.error.code === 'MEMBERSHIP_ALREADY_EXISTS';

  // ---- Footer: the one main action for the current situation ----
  let footer: React.ReactNode = null;
  if (signedIn && emailMatches) {
    footer = alreadyMember ? (
      <Button title={t('invite.openApp')} icon="home" onPress={() => openCircle(null)} />
    ) : (
      <Button title={t('invite.join')} icon="check" loading={accept.isPending} onPress={() => accept.mutate()} />
    );
  } else if (signedIn) {
    footer = (
      <Button
        title={t('invite.logoutAndContinue')}
        icon="logout"
        variant="secondary"
        onPress={() => signOut()}
      />
    );
  } else if (mode === 'register') {
    footer = (
      <>
        <Button
          title={t('invite.createAndJoin')}
          icon="check"
          loading={register.isPending}
          onPress={() => void registerForm.handleSubmit((v) => register.mutate(v))()}
        />
        <Button title={t('common.back')} variant="ghost" onPress={() => setMode('choose')} />
      </>
    );
  } else {
    footer = (
      <>
        <Button
          title={t('invite.haveAccountLogin')}
          icon="login"
          onPress={() => {
            setPendingInvite(token);
            router.push({ pathname: '/login', params: { email: data.email } });
          }}
        />
        <Button title={t('invite.createAndJoin')} icon="personAdd" variant="secondary" onPress={() => setMode('register')} />
      </>
    );
  }

  return (
    <Screen header={<TopBar title={t('invite.enterTitle')} onBack={goBack} />} footer={footer}>
      <View>
        <AppText variant="title">{t('invite.heading')}</AppText>
        {t('invite.headingSecondary') ? <AppText color="textSecondary">{t('invite.headingSecondary')}</AppText> : null}
      </View>

      {/* Preview card (kit): who invited you, which circle, your role */}
      <View style={styles.preview}>
        <View style={styles.inviterRow}>
          <View style={styles.avatar}>
            <AppText variant="label" color="onPrimarySoft">
              {initials(data.inviterName)}
            </AppText>
          </View>
          <View style={styles.flex}>
            <AppText variant="label">{t('invite.invitedYou', { inviter: data.inviterName })}</AppText>
            <AppText variant="small" color="textSecondary">
              {data.circleName}
            </AppText>
          </View>
        </View>
        <View style={styles.inner}>
          <View style={styles.flex}>
            <AppText variant="labelSm" color="textSecondary">
              {t('invite.inviteFor')}
            </AppText>
            <AppText variant="titleMd">{data.email}</AppText>
          </View>
          <RoleBadge role={data.role} />
        </View>
      </View>

      {signedIn && !emailMatches ? (
        <Notice
          tone="warning"
          message={t('invite.wrongAccount', { inviteEmail: data.email, userEmail: user?.email ?? '' })}
        />
      ) : null}

      {alreadyMember ? <Notice tone="success" message={t('errors.alreadyMember')} /> : null}
      {accept.isError && !alreadyMember ? (
        <Notice tone="danger" message={t(getErrorMessageKey(accept.error))} />
      ) : null}
      {register.isError ? <Notice tone="danger" message={t(getErrorMessageKey(register.error))} /> : null}

      {!signedIn && mode === 'register' ? (
        <View style={styles.form}>
          <AppText color="textSecondary">{t('invite.registerHint')}</AppText>
          <Input label={t('auth.email')} value={data.email} editable={false} />
          <FormInput
            control={registerForm.control}
            name="name"
            label={t('auth.name')}
            placeholder={t('auth.namePlaceholder')}
            autoCapitalize="words"
            autoComplete="name"
          />
          <FormInput
            control={registerForm.control}
            name="phone"
            label={t('auth.phoneOptional')}
            placeholder={t('auth.phonePlaceholder')}
            keyboardType="phone-pad"
            autoComplete="tel"
          />
          <FormInput
            control={registerForm.control}
            name="password"
            password
            label={t('auth.newPassword')}
            hint={t('auth.passwordHint')}
            autoComplete="new-password"
          />
        </View>
      ) : null}
    </Screen>
  );
}

/** "Sunita Devi" → "SD" */
function initials(name?: string) {
  return (name ?? '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
}

const styles = StyleSheet.create({
  preview: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(15,107,92,0.4)',
    borderRadius: Radius.md,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  inviterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    padding: Spacing.md,
  },
  flex: {
    flex: 1,
  },
  form: {
    gap: Spacing.md,
  },
});
