import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ApiError, getErrorMessageKey } from '@/api/errors';
import { acceptAndRegister, acceptInvitation, extractInviteToken, getInvitation } from '@/api/invitations.api';
import { AuthScreen, type AuthScreenHandle } from '@/components/auth/AuthScreen';
import { LogoutButton } from '@/components/auth/LogoutButton';
import { RoleBadge } from '@/components/circle/RoleBadge';
import { FormInput } from '@/components/form/FormInput';
import { LinkPhoneSheet } from '@/components/auth/LinkPhoneSheet';
import { TermsConsent } from '@/components/legal/TermsConsent';
import { AppText, Button, ErrorState, Input, LoadingState, Notice } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { cleanPhone, showMobile, inviteRegisterSchema, type InviteRegisterForm } from '@/features/auth/schemas';
import { LEGAL_VERSION } from '@/features/legal/sections';
import { circleKeys } from '@/features/circles/use-circles';
import { makeStyles } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';

/**
 * Opened from a link (careosmobile://invite/<token>) or after entering a code.
 * Shows who invited you, then lets you join — logging in or creating an account if needed.
 */
export default function InviteScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ token: string }>();
  const token = extractInviteToken(params.token ?? '');
  const queryClient = useQueryClient();

  const status = useSessionStore((s) => s.status);
  const user = useSessionStore((s) => s.user);
  const { signIn, setActiveCircle, setPendingInvite } = useSessionStore.getState();
  const signedIn = status === 'signedIn';

  const [mode, setMode] = useState<'choose' | 'register'>('choose');
  const [linkOpen, setLinkOpen] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [showAgreeError, setShowAgreeError] = useState(false);

  const page = useRef<AuthScreenHandle>(null);

  const invite = useQuery({
    queryKey: ['invitation', token],
    queryFn: () => getInvitation(token!),
    enabled: !!token,
    staleTime: 0,
    gcTime: 0,
    networkMode: 'always',
  });

  // "Finish this invite after login" is used up when the person joins or leaves, not at login: this screen
  // is still open under the login screen then, and the start screen needs it to come back here.
  const openCircle = async (circleId: string | null) => {
    setPendingInvite(null);
    await queryClient.invalidateQueries({ queryKey: circleKeys.all });
    if (circleId) setActiveCircle(String(circleId));
    router.replace('/home');
  };

  const accept = useMutation({
    mutationFn: () => acceptInvitation(token!),
    onSuccess: (res) => page.current?.leave(() => openCircle(res.careCircleId)),
  });

  const registerForm = useForm<InviteRegisterForm>({
    resolver: zodResolver(inviteRegisterSchema),
    defaultValues: { name: '', phone: '', password: '' },
  });

  const register = useMutation({
    mutationFn: (v: InviteRegisterForm) =>
      acceptAndRegister(token!, { name: v.name.trim(), password: v.password, phone: cleanPhone(v.phone), termsVersion: LEGAL_VERSION }),
    onSuccess: (res) =>
      page.current?.leave(async () => {
        await signIn(res);
        await openCircle(res.careCircleId);
      }),
  });

  const goBack = () => {
    setPendingInvite(null);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (!token) {
    return (
      <AuthScreen title={t('invite.enterTitle')} subtitle={t('invite.welcome')} onBack={goBack}>
        <ErrorState message={t('invite.codeInvalid')} />
        <Button title={t('invite.enterTitle')} variant="secondary" onPress={() => router.replace('/invite')} />
      </AuthScreen>
    );
  }

  if (invite.isPending) {
    return (
      <AuthScreen title={t('invite.enterTitle')} subtitle={t('invite.welcome')} onBack={goBack}>
        <LoadingState message={t('invite.checking')} />
      </AuthScreen>
    );
  }

  if (invite.isError) {
    return (
      <AuthScreen title={t('invite.enterTitle')} subtitle={t('invite.welcome')} onBack={goBack}>
        <Notice tone="danger" message={t(getErrorMessageKey(invite.error))} />
        {invite.error instanceof ApiError && invite.error.isNetworkError ? (
          <Button title={t('common.tryAgain')} icon="refresh" variant="secondary" loading={invite.isFetching} onPress={() => invite.refetch()} />
        ) : (
          <Button title={t('invite.enterTitle')} icon="groupAdd" variant="secondary" onPress={() => router.replace('/invite')} />
        )}
      </AuthScreen>
    );
  }

  const data = invite.data;
  /** Set when the invite is for a phone number instead of an email. */
  const invitePhone = data.phone || null;
  const isForMe = invitePhone
    ? user?.loginPhone === invitePhone
    : !!user?.email && user.email.toLowerCase() === data.email.toLowerCase();
  const alreadyMember = accept.error instanceof ApiError && accept.error.code === 'MEMBERSHIP_ALREADY_EXISTS';

  // ---- Footer: the one main action for the current situation ----
  let footer: React.ReactNode = null;
  if (signedIn && isForMe) {
    footer = alreadyMember ? (
      <Button title={t('invite.openApp')} icon="home" onPress={() => openCircle(null)} />
    ) : (
      <Button title={t('invite.join')} icon="check" loading={accept.isPending} onPress={() => accept.mutate()} />
    );
  } else if (signedIn) {
    footer = (
      <>
        {invitePhone ? (
          <Button title={t('invite.phoneIsMine')} icon="call" onPress={() => setLinkOpen(true)} />
        ) : null}
        <LogoutButton title={t('invite.logoutAndContinue')} />
      </>
    );
  } else if (invitePhone) {
    // Works for new people too: a new number is asked for a name.
    footer = (
      <Button
        title={t('phoneLogin.title')}
        icon="call"
        onPress={() => {
          setPendingInvite(token);
          router.push({ pathname: '/phone-login', params: { phone: invitePhone, fixed: '1' } });
        }}
      />
    );
  } else if (mode === 'register') {
    footer = (
      <>
        <Button
          title={t('invite.createAndJoin')}
          icon="check"
          loading={register.isPending}
          onPress={() => void registerForm.handleSubmit((v) => (agreed ? register.mutate(v) : setShowAgreeError(true)))()}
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
    <AuthScreen ref={page} compact title={t('invite.heading')} subtitle={t('invite.welcome')} onBack={goBack} footer={footer}>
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
            <AppText variant="titleMd">{invitePhone ? showMobile(invitePhone) : data.email}</AppText>
          </View>
          <RoleBadge role={data.role} />
        </View>
      </View>

      {signedIn && !isForMe ? (
        <Notice
          tone="warning"
          message={
            invitePhone
              ? t('invite.wrongPhone', { phone: showMobile(invitePhone) })
              : t('invite.wrongAccount', { inviteEmail: data.email, userEmail: user?.email ?? user?.name ?? '' })
          }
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
          <TermsConsent
            checked={agreed}
            onChange={(next) => {
              setAgreed(next);
              if (next) setShowAgreeError(false);
            }}
            error={showAgreeError}
          />
        </View>
      ) : null}
      <LinkPhoneSheet
        visible={linkOpen}
        phone={invitePhone ?? undefined}
        fixed
        onClose={() => setLinkOpen(false)}
        onLinked={() => setLinkOpen(false)}
      />
    </AuthScreen>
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

const useStyles = makeStyles((colors) => ({
  preview: {
    backgroundColor: colors.surface,
    borderRadius: Radius.lg,
    boxShadow: '0 4px 14px rgba(31, 42, 46, 0.07)',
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
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radius.sm,
    padding: Spacing.md,
  },
  flex: {
    flex: 1,
  },
  form: {
    gap: Spacing.md,
  },
}));
