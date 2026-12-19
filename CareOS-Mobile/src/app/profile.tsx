import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, View } from 'react-native';

import { deleteAccount, updateProfile, type HandOverCircle } from '@/api/auth.api';
import { ApiError, getErrorMessageKey } from '@/api/errors';
import { unlinkPhone } from '@/api/phone.api';
import { LinkPhoneSheet } from '@/components/auth/LinkPhoneSheet';
import { PhoneCode } from '@/components/auth/PhoneCode';
import { Avatar } from '@/components/home/TodayCards';
import { PhotoSheet } from '@/components/profile/PhotoSheet';
import { AppText, BottomSheet, Button, Input, Notice, PasswordInput, Pill, Screen, Toast, TopBar } from '@/components/ui';
import { ROLE_ICONS } from '@/constants/roles';
import { Spacing } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { cleanPhone, showMobile } from '@/features/auth/schemas';
import { usePhoneLoginAvailable } from '@/features/auth/use-phone-login';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useOutbox } from '@/features/outbox/store';
import { useSessionStore } from '@/store/session-store';

// Same rule as Create account.
const PHONE = /^\+?[0-9][0-9\s-]{8,15}$/;

/** My profile (kit screen 14): change name and phone, and delete my account. */
export default function ProfileScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const setUser = useSessionStore((s) => s.setUser);
  const { role, circle } = useActiveCircle();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/more'));

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [submitted, setSubmitted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const phoneLogin = usePhoneLoginAvailable();

  const unlink = useMutation({
    mutationFn: unlinkPhone,
    onSuccess: (updated) => {
      setUser(updated);
      setToast(t('phoneLogin.turnedOff'));
    },
  });

  const save = useMutation({
    mutationFn: updateProfile,
    onSuccess: (updated) => {
      setUser(updated);
      setName(updated.name);
      setPhone(updated.phone ?? '');
      setSubmitted(false);
      setToast(t('profile.saved'));
    },
  });

  const cleanName = name.trim().replace(/\s+/g, ' ');
  const typedPhone = phone.trim();
  const newPhone = typedPhone ? cleanPhone(typedPhone) : '';
  const nameError = cleanName.length < 2 ? t('profile.nameInvalid') : undefined;
  const phoneError = typedPhone && !PHONE.test(typedPhone) ? t('validation.phoneInvalid') : undefined;
  const changed = cleanName !== (user?.name ?? '') || newPhone !== (user?.phone ?? '');

  const submit = () => {
    setSubmitted(true);
    if (nameError || phoneError || !changed) return;
    save.mutate({ name: cleanName, phone: newPhone });
  };

  return (
    <View style={styles.flex}>
      <Screen
        header={<TopBar title={t('profile.title')} onBack={goBack} />}
        footer={
          <Button
            title={t('profile.save')}
            icon="check"
            loading={save.isPending}
            disabled={!changed}
            onPress={submit}
          />
        }>
        <View style={styles.hero}>
          <View style={styles.avatarRing}>
            <Avatar name={cleanName || user?.name} photo={user?.profilePhoto} size={112} />
          </View>
          <Button
            title={t(user?.profilePhoto ? 'profile.photo.change' : 'profile.photo.add')}
            icon="camera"
            variant="secondary"
            onPress={() => setPhotoOpen(true)}
          />
          {role ? (
            <View style={styles.center}>
              <Pill tone="primary" icon={ROLE_ICONS[role]} label={t(`roles.${role}`)} />
            </View>
          ) : null}
          {circle?.careRecipient?.fullName ? (
            <AppText variant="small" color="textSecondary" align="center">
              {t('profile.caringFor', { name: circle.careRecipient.fullName })}
            </AppText>
          ) : null}
        </View>

        <Input
          label={t('profile.name')}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          autoComplete="name"
          maxLength={100}
          error={submitted ? nameError : undefined}
        />
        <Input
          label={t('profile.phone')}
          value={phone}
          onChangeText={setPhone}
          placeholder={t('profile.noPhone')}
          keyboardType="phone-pad"
          autoComplete="tel"
          maxLength={20}
          error={submitted ? phoneError : undefined}
        />
        {user?.email ? (
          <>
            <Input label={t('profile.email')} value={user.email} editable={false} />
            <AppText variant="small" color="textSecondary">
              {t('profile.emailFixed')}
            </AppText>
          </>
        ) : null}
        {save.error ? <Notice tone="danger" message={t(getErrorMessageKey(save.error))} /> : null}

        {phoneLogin || user?.loginPhone ? (
          <View style={styles.section}>
            <AppText variant="label">{t('phoneLogin.title')}</AppText>
            <AppText variant="small" color="textSecondary">
              {user?.loginPhone ? t('phoneLogin.isOn', { phone: showMobile(user.loginPhone) }) : t('phoneLogin.isOff')}
            </AppText>
            {unlink.error ? <Notice tone="danger" message={t(getErrorMessageKey(unlink.error))} /> : null}
            {phoneLogin ? (
              <Button
                title={t(user?.loginPhone ? 'phoneLogin.changeNumber' : 'phoneLogin.turnOn')}
                icon="call"
                variant="secondary"
                onPress={() => setLinkOpen(true)}
              />
            ) : null}
            {user?.loginPhone && user.hasPassword !== false ? (
              <Button title={t('phoneLogin.turnOff')} variant="ghost" loading={unlink.isPending} onPress={() => unlink.mutate()} />
            ) : null}
          </View>
        ) : null}

        <View style={styles.section}>
          <AppText variant="label">{t('account.title')}</AppText>
          <AppText variant="small" color="textSecondary">
            {t('account.intro')}
          </AppText>
          <Button title={t('account.delete')} icon="delete" variant="dangerSoft" onPress={() => setDeleteOpen(true)} />
        </View>
      </Screen>
      <LinkPhoneSheet
        visible={linkOpen}
        phone={user?.loginPhone ? undefined : (user?.phone ?? undefined)}
        onClose={() => setLinkOpen(false)}
        onLinked={() => {
          setLinkOpen(false);
          setToast(t('phoneLogin.turnedOn'));
        }}
      />
      <PhotoSheet visible={photoOpen} onClose={() => setPhotoOpen(false)} onSaved={setToast} />
      <DeleteAccountSheet visible={deleteOpen} onClose={() => setDeleteOpen(false)} />
      <Toast
        message={toast ?? ''}
        visible={!!toast}
        onClose={() => setToast(null)}
        okLabel={t('common.ok')}
        icon="check"
        bottom={Spacing.xl * 3}
      />
    </View>
  );
}

/** Explains what happens, asks for the password (or an SMS code when there is none), and handles "hand over first". */
function DeleteAccountSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const signOut = useSessionStore((s) => s.signOut);
  const setActiveCircle = useSessionStore((s) => s.setActiveCircle);
  const user = useSessionStore((s) => s.user);
  const codePhone = user?.hasPassword === false ? user.loginPhone : null;
  const [password, setPassword] = useState('');

  const remove = useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => {
      // The server already removed this phone's logins and push; just clear the phone.
      useOutbox.getState().removeUser(useSessionStore.getState().user?.id ?? '');
      void signOut({ callServer: false }).then(() => router.replace('/'));
      const message = t('account.deleted');
      if (Platform.OS === 'web') globalThis.alert?.(message);
      else Alert.alert(t('account.deletedTitle'), message);
    },
  });

  const handOver =
    remove.error instanceof ApiError && remove.error.code === 'HAND_OVER_FIRST'
      ? ((remove.error.data as { circles?: HandOverCircle[] } | undefined)?.circles ?? [])
      : null;

  const close = () => {
    setPassword('');
    remove.reset();
    onClose();
  };

  const openFamily = (circleId: string) => {
    setActiveCircle(circleId);
    close();
    router.push('/circle/members');
  };

  const confirm = (proof: { password: string } | { code: string }) => {
    const run = () => remove.mutate(proof);
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(t('account.confirmMessage'))) run();
      return;
    }
    Alert.alert(t('account.confirmTitle'), t('account.confirmMessage'), [
      { text: t('common.back'), style: 'cancel' },
      { text: t('account.deleteForever'), style: 'destructive', onPress: run },
    ]);
  };

  return (
    <BottomSheet visible={visible} title={t('account.delete')} onClose={close}>
      {handOver ? (
        <>
          <Notice tone="warning" message={t('account.handOverFirst')} />
          {handOver.map((c) => (
            <Button
              key={c.id}
              title={t('account.openFamily', { name: c.patientName || c.name })}
              icon="family"
              variant="secondary"
              onPress={() => openFamily(c.id)}
            />
          ))}
          <AppText variant="small" color="textSecondary">
            {t('account.handOverHow')}
          </AppText>
          <Button title={t('common.back')} variant="ghost" onPress={close} />
        </>
      ) : (
        <>
          <AppText>{t('account.whatHappens')}</AppText>
          <View style={styles.points}>
            <AppText variant="small">• {t('account.pointShared')}</AppText>
            <AppText variant="small">• {t('account.pointAlone')}</AppText>
            <AppText variant="small">• {t('account.pointLogin')}</AppText>
          </View>
          {codePhone && visible ? (
            <PhoneCode
              phone={codePhone}
              fixed
              danger
              intro={t('phoneLogin.deleteIntro')}
              submitLabel={t('account.deleteForever')}
              busy={remove.isPending}
              error={remove.error}
              onSubmit={(_phone, code) => confirm({ code })}
              onReset={remove.reset}
            />
          ) : null}
          {codePhone ? null : (
            <>
              <PasswordInput
                label={t('account.passwordLabel')}
                value={password}
                onChangeText={setPassword}
                autoComplete="current-password"
              />
              {remove.error ? <Notice tone="danger" message={t(getErrorMessageKey(remove.error))} /> : null}
              <Button
                title={t('account.deleteForever')}
                icon="delete"
                variant="danger"
                loading={remove.isPending}
                disabled={!password}
                onPress={() => confirm({ password })}
              />
            </>
          )}
          <Button title={t('common.back')} variant="ghost" onPress={close} disabled={remove.isPending} />
        </>
      )}
    </BottomSheet>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  hero: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
  },
  avatarRing: {
    padding: 4,
    borderRadius: 64,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  center: {
    alignItems: 'center',
  },
  section: {
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  points: {
    gap: Spacing.xs,
  },
}));
