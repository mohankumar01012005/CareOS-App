import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, Platform, Share, View } from 'react-native';

import { ASSIGNABLE_ROLES, type CircleMember } from '@/api/circles.api';
import { getErrorMessageKey } from '@/api/errors';
import { INVITE_ROLES, type CircleInvitation, type CreatedInvitation, type InviteRole } from '@/api/invitations.api';
import { Avatar } from '@/components/home/TodayCards';
import { AppText, BottomSheet, Button, Chip, ErrorState, Icon, Input, LoadingState, Notice, Pill, Screen, Toast, TopBar, useConfirm } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { ROLE_ICONS, type Role } from '@/constants/roles';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { indianMobile, showMobile } from '@/features/auth/schemas';
import { usePhoneLoginAvailable } from '@/features/auth/use-phone-login';
import { lastActive } from '@/features/circles/last-active';
import { useActiveCircle } from '@/features/circles/use-circles';
import {
  inviteLink,
  useChangeMemberRole,
  useCircleMembers,
  useCreateInvitation,
  useInvitations,
  useMakeMainCaretaker,
  useRemoveMember,
  useRevokeInvitation,
} from '@/features/circles/use-members';
import { WithChoices } from '@/components/routine/WithPatient';
import { canBeWith, isWith, useSetWithPatient } from '@/features/routine/with-patient';
import { useSessionStore } from '@/store/session-store';
import { daysFromToday } from '@/utils/time';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Everyone looking after the patient, plus invites (main caretaker). */
export default function MembersScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const me = useSessionStore((s) => s.user);
  const members = useCircleMembers(circleId);
  const invites = useInvitations(circleId, can.manageMembers);
  const revoke = useRevokeInvitation(circleId);
  const [inviteOpen, setInviteOpen] = useState(false);
  /** Opened from a person's details: `manage` is their user id, until something else is chosen here. */
  const { manage } = useLocalSearchParams<{ manage?: string }>();
  const [chosen, setManaging] = useState<CircleMember | null>();
  const [toast, setToast] = useState<string | null>(null);
  /** Main caretaker can change anyone except themselves and the main caretaker. */
  const canManage = (m: CircleMember) => can.manageMembers && m.user?.id !== me?.id && m.role !== 'MAIN_CARETAKER';
  /** Both caretakers say who is with the patient, for themselves too. */
  const canOpen = (m: CircleMember) => canManage(m) || (can.allowRoutine && canBeWith(m.role));
  const asked = manage ? members.data?.members.find((m) => m.user?.id === manage && canOpen(m)) : null;
  const managing = chosen === undefined ? (asked ?? null) : chosen;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/more'));

  const { ask, confirmDialog } = useConfirm();
  const confirmRevoke = (inv: CircleInvitation) => {
    const onConfirm = () =>
      revoke.mutate(inv.id, {
        onSuccess: () => setToast(t('members.inviteCancelled')),
        onError: (e) => setToast(t(getErrorMessageKey(e))),
      });
    ask({
      icon: 'cancel',
      title: t('members.cancelInvite'),
      message: t('members.cancelConfirm', { email: invitedName(inv) }),
      confirmLabel: t('members.cancelInvite'),
      cancelLabel: t('common.back'),
      onConfirm,
    });
  };

  let body;
  if (members.isPending) {
    body = <LoadingState />;
  } else if (!members.data) {
    body = <ErrorState message={t(getErrorMessageKey(members.error))} onRetry={() => members.refetch()} retrying={members.isFetching} />;
  } else {
    const list = members.data.members;
    body = (
      <>
        <Appear style={styles.card}>
          {list.map((m, i) => (
            <MemberRow
              key={m.id}
              member={m}
              isMe={m.user?.id === me?.id}
              divider={i > 0}
              onManage={canOpen(m) ? () => setManaging(m) : undefined}
            />
          ))}
        </Appear>
        {list.some(canOpen) ? (
          <AppText variant="small" color="textSecondary">
            {list.some(canManage) ? t('members.tapToChange') : t('with.help', { name: circle?.careRecipient?.fullName ?? '' })}
          </AppText>
        ) : null}
      </>
    );
  }

  const pending = invites.data ?? [];

  return (
    <View style={styles.flex}>
      <Screen
        header={<TopBar title={t('members.title')} onBack={goBack} />}
        footer={can.manageMembers ? <Button title={t('members.invite')} icon="personAdd" onPress={() => setInviteOpen(true)} /> : undefined}
        refreshControl={
          <PullRefresh
            refreshing={members.isRefetching}
            onRefresh={() => {
              void members.refetch();
              if (can.manageMembers) void invites.refetch();
            }}
            colors={[colors.primary]}
          />
        }>
        <AppText color="textSecondary">{t('members.subtitle', { name: circle?.careRecipient?.fullName ?? '' })}</AppText>
        {body}

        {can.manageMembers && pending.length ? (
          <>
            <AppText variant="titleMd">{t('members.pending')}</AppText>
            <Appear style={styles.card}>
              {pending.map((inv, i) => {
                const days = Math.max(0, daysFromToday(inv.expiresAt));
                return (
                  <View key={inv.id} style={[styles.row, i > 0 && styles.divider]}>
                    <View style={styles.pendingIcon}>
                      <Icon name={inv.phone ? 'call' : 'email'} size={22} color="onAccentSoft" />
                    </View>
                    <View style={styles.flex}>
                      <AppText variant="label" numberOfLines={1}>
                        {invitedName(inv)}
                      </AppText>
                      <AppText variant="small" color="textSecondary">
                        {t(`roles.${inv.role}`)} • {t('members.expiresIn', { count: days })}
                      </AppText>
                    </View>
                    <Pressable
                      onPress={() => confirmRevoke(inv)}
                      accessibilityRole="button"
                      accessibilityLabel={t('members.cancelInviteFor', { email: invitedName(inv) })}
                      style={styles.iconBtn}>
                      <Icon name="close" size={22} color="textSecondary" />
                    </Pressable>
                  </View>
                );
              })}
            </Appear>
            <AppText variant="small" color="textSecondary">
              {t('members.pendingHelp')}
            </AppText>
          </>
        ) : null}

        {!can.manageMembers ? <Notice tone="info" message={t('members.viewOnly')} /> : null}
      </Screen>

      <InviteSheet
        visible={inviteOpen}
        onClose={() => setInviteOpen(false)}
        circleId={circleId}
        patient={circle?.careRecipient?.fullName ?? ''}
        inviter={me?.name ?? ''}
      />
      <ManageSheet
        member={managing}
        canManage={!!managing && canManage(managing)}
        circleId={circleId}
        patient={circle?.careRecipient?.fullName ?? ''}
        onClose={() => setManaging(null)}
        onDone={(message) => {
          setManaging(null);
          setToast(message);
        }}
      />
      {confirmDialog}
      <Toast message={toast ?? ''} visible={!!toast} onClose={() => setToast(null)} okLabel={t('common.ok')} bottom={Spacing.xl * 3} />
    </View>
  );
}

/** Who the invite is for: an email or a phone number. */
function invitedName(invite: CircleInvitation) {
  return invite.phone ? showMobile(invite.phone) : invite.email;
}

function MemberRow({
  member,
  isMe,
  divider,
  onManage,
}: {
  member: CircleMember;
  isMe: boolean;
  divider: boolean;
  onManage?: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const name = member.user?.name ?? t('members.unknown');
  const phone = member.user?.phone;
  const active = isMe ? null : lastActive(t, member.user?.lastActiveAt);
  return (
    <Pressable
      onPress={onManage}
      disabled={!onManage}
      accessibilityRole={onManage ? 'button' : undefined}
      accessibilityLabel={onManage ? t('members.manageName', { name, role: t(`roles.${member.role}`) }) : undefined}
      style={({ pressed }) => [styles.row, divider && styles.divider, pressed && styles.pressed]}>
      <Avatar name={name} photo={member.user?.profilePhoto} size={48} />
      <View style={styles.flex}>
        <AppText variant="label" numberOfLines={1}>
          {isMe ? t('members.you', { name }) : name}
        </AppText>
        <View style={styles.roleRow}>
          <Pill tone="primary" icon={ROLE_ICONS[member.role]} label={t(`roles.${member.role}`)} />
          {isWith(member.withPatient) ? <Pill tone="success" icon="check" label={t('with.pill')} /> : null}
          {member.withPatient?.asked ? <Pill tone="warning" label={t('with.pillAsks')} /> : null}
        </View>
        {active ? (
          <View style={styles.activeRow}>
            {active.online ? <View style={styles.activeDot} /> : null}
            <AppText variant="small" color={active.online ? 'onSuccessSoft' : 'textSecondary'} style={styles.flex}>
              {active.label}
            </AppText>
          </View>
        ) : null}
      </View>
      {phone && !isMe ? (
        <Pressable
          onPress={() => Linking.openURL(`tel:${phone}`)}
          accessibilityRole="button"
          accessibilityLabel={t('members.callName', { name })}
          style={[styles.iconBtn, styles.callBtn]}>
          <Icon name="call" size={22} color="onPrimarySoft" />
        </Pressable>
      ) : null}
      {onManage ? <Icon name="edit" size={22} color="primary" /> : null}
    </Pressable>
  );
}

/** Caretakers: may this person mark the daily routine. Main caretaker: change a member's role, hand over the main caretaker role, or remove them. */
function ManageSheet({
  member,
  canManage,
  circleId,
  patient,
  onClose,
  onDone,
}: {
  member: CircleMember | null;
  /** False: only "with the patient" can be chosen (second caretaker, or my own entry). */
  canManage: boolean;
  circleId: string;
  patient: string;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const changeRole = useChangeMemberRole(circleId);
  const remove = useRemoveMember(circleId);
  const makeMain = useMakeMainCaretaker(circleId);
  const withPatient = useSetWithPatient(circleId);
  const [picked, setPicked] = useState<Role | null>(null);
  const name = member?.user?.name ?? t('members.unknown');
  const role = picked ?? member?.role ?? 'FAMILY_MEMBER';

  const reset = () => {
    setPicked(null);
    changeRole.reset();
    remove.reset();
    makeMain.reset();
    withPatient.reset();
  };
  const close = () => {
    reset();
    onClose();
  };
  const finish = (message: string) => {
    reset();
    onDone(message);
  };
  const busy = changeRole.isPending || remove.isPending || makeMain.isPending || withPatient.isPending;

  const saveRole = () => {
    if (!member || role === member.role) return close();
    changeRole.mutate(
      { memberId: member.id, role },
      { onSuccess: () => finish(t('members.roleChanged', { name, role: t(`roles.${role}`) })) },
    );
  };

  const { ask, confirmDialog } = useConfirm();
  const confirmRemove = () => {
    if (!member) return;
    ask({
      icon: 'remove',
      title: t('members.removeTitle', { name }),
      message: t('members.removeConfirm', { name, patient }),
      confirmLabel: t('members.remove'),
      cancelLabel: t('common.back'),
      onConfirm: () => remove.mutate(member.id, { onSuccess: () => finish(t('members.removed', { name })) }),
    });
  };

  const confirmMakeMain = () => {
    if (!member) return;
    const run = () => makeMain.mutate(member.id, { onSuccess: () => finish(t('members.mainChanged', { name })) });
    const message = t('members.makeMainConfirm', { name, patient });
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(message)) run();
      return;
    }
    Alert.alert(t('members.makeMainTitle', { name }), message, [
      { text: t('common.back'), style: 'cancel' },
      { text: t('members.makeMain'), onPress: run },
    ]);
  };

  const error = changeRole.error ?? remove.error ?? makeMain.error ?? withPatient.error;

  return (
    <BottomSheet visible={!!member} title={name} onClose={close}>
      {member && canBeWith(member.role) ? (
        <>
          <AppText variant="label">{t('with.section', { name, patient })}</AppText>
          <WithChoices
            state={member.withPatient}
            busy={busy}
            onPick={(mode) => withPatient.mutate({ memberId: member.id, mode }, { onSuccess: () => finish(t('visits.saved')) })}
          />
          <AppText variant="small" color="textSecondary">
            {t('with.help', { name: patient })}
          </AppText>
        </>
      ) : null}
      {error ? <Notice tone="danger" message={t(getErrorMessageKey(error))} /> : null}
      {canManage ? (
        <>
          <AppText variant="label">{t('members.changeRole')}</AppText>
          <View style={styles.chips}>
            {ASSIGNABLE_ROLES.map((r) => (
              <Chip key={r} icon={ROLE_ICONS[r]} label={t(`roles.${r}`)} selected={r === role} onPress={() => setPicked(r)} />
            ))}
          </View>
          <AppText variant="small" color="textSecondary">
            {t(`members.roleHelp.${role as Exclude<Role, 'MAIN_CARETAKER'>}`)}
          </AppText>
          <Button
            title={t('members.saveRole')}
            icon="check"
            loading={changeRole.isPending}
            disabled={busy || role === member?.role}
            onPress={saveRole}
          />
          {member && member.role !== 'CARE_RECEIVER' ? (
            <Button
              title={t('members.makeMain')}
              icon="verified"
              variant="secondary"
              loading={makeMain.isPending}
              disabled={busy}
              onPress={confirmMakeMain}
            />
          ) : null}
          <Button title={t('members.remove')} icon="remove" variant="dangerSoft" loading={remove.isPending} disabled={busy} onPress={confirmRemove} />
        </>
      ) : null}
      {confirmDialog}
    </BottomSheet>
  );
}

/** Email + role → invite is emailed by the server; WhatsApp / copy as extra ways to send it. */
function InviteSheet({
  visible,
  onClose,
  circleId,
  patient,
  inviter,
}: {
  visible: boolean;
  onClose: () => void;
  circleId: string;
  patient: string;
  inviter: string;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const create = useCreateInvitation(circleId);
  const phoneLogin = usePhoneLoginAvailable();
  const [by, setBy] = useState<'email' | 'phone'>('email');
  const byPhone = phoneLogin && by === 'phone';
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<InviteRole>('FAMILY_MEMBER');
  const [submitted, setSubmitted] = useState(false);
  const [created, setCreated] = useState<CreatedInvitation | null>(null);
  const [copied, setCopied] = useState(false);

  const close = () => {
    onClose();
    setEmail('');
    setPhone('');
    setBy('email');
    setRole('FAMILY_MEMBER');
    setSubmitted(false);
    setCreated(null);
    setCopied(false);
    create.reset();
  };

  const message = (c: CreatedInvitation) =>
    t('members.shareMessage', {
      inviter,
      patient,
      role: t(`roles.${c.invitation.role}`),
      link: inviteLink(c.token),
      code: c.token,
      email: invitedName(c.invitation),
    });

  const share = async (c: CreatedInvitation) => {
    try {
      await Share.share({ message: message(c) });
    } catch {
      // closed the share sheet
    }
  };

  const mobile = indianMobile(phone);
  const emailError = !EMAIL.test(email.trim()) ? t('members.emailInvalid') : undefined;
  const submit = () => {
    setSubmitted(true);
    if (byPhone ? !mobile : emailError) return;
    create.mutate(
      byPhone && mobile ? { phone: mobile, role } : { email: email.trim().toLowerCase(), role },
      {
        onSuccess: (c) => {
          setCreated(c);
          // Not emailed (server has no email set up, or it failed): open the share sheet right away, as before.
          if (!c.emailSent) void share(c);
        },
      },
    );
  };

  return (
    <BottomSheet
      visible={visible}
      title={created ? (created.emailSent ? t('members.inviteEmailed') : t('members.inviteReady')) : t('members.inviteTitle')}
      onClose={close}
      footer={
        created ? null : (
          <>
            {create.error ? <Notice tone="danger" message={t(getErrorMessageKey(create.error))} /> : null}
            <Button title={t('members.sendInvite')} icon="share" loading={create.isPending} onPress={submit} />
          </>
        )
      }>
      {created ? (
        <>
          <View style={styles.ready}>
            <Icon name="check" size={28} color="success" />
            <AppText style={styles.flex}>
              {t(created.emailSent ? 'members.inviteEmailedMessage' : 'members.inviteReadyMessage', {
                email: invitedName(created.invitation),
              })}
            </AppText>
          </View>
          <Button
            title={t('members.shareWhatsApp')}
            icon="share"
            variant={created.emailSent ? 'secondary' : 'primary'}
            onPress={() => share(created)}
          />
          <Button
            title={copied ? t('members.copied') : t('members.copyCode')}
            icon={copied ? 'check' : 'paste'}
            variant="secondary"
            onPress={async () => {
              await Clipboard.setStringAsync(message(created));
              setCopied(true);
            }}
          />
          <Button title={t('common.done')} variant="ghost" onPress={close} />
        </>
      ) : (
        <>
          {phoneLogin ? (
            <View style={styles.chips}>
              <Chip icon="email" label={t('members.byEmail')} selected={!byPhone} onPress={() => setBy('email')} />
              <Chip icon="call" label={t('members.byPhone')} selected={byPhone} onPress={() => setBy('phone')} />
            </View>
          ) : null}
          <AppText color="textSecondary">{t(byPhone ? 'members.invitePhoneHelp' : 'members.inviteHelp')}</AppText>
          {byPhone ? (
            <Input
              label={t('members.phoneLabel')}
              value={phone}
              onChangeText={setPhone}
              placeholder={t('phoneLogin.numberPlaceholder')}
              keyboardType="phone-pad"
              maxLength={18}
              error={submitted && !mobile ? t('phoneLogin.numberInvalid') : undefined}
            />
          ) : (
            <Input
              label={t('members.emailLabel')}
              value={email}
              onChangeText={setEmail}
              placeholder={t('members.emailPlaceholder')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              error={submitted ? emailError : undefined}
            />
          )}
          <AppText variant="label">{t('members.roleLabel')}</AppText>
          <View style={styles.chips}>
            {INVITE_ROLES.map((r) => (
              <Chip key={r} icon={ROLE_ICONS[r]} label={t(`roles.${r}`)} selected={r === role} onPress={() => setRole(r)} />
            ))}
          </View>
          <AppText variant="small" color="textSecondary">
            {t(`members.roleHelp.${role}`)}
          </AppText>
        </>
      )}
    </BottomSheet>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  card: {
    ...cardSurface(colors),
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget.min + Spacing.xl,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  activeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.success,
  },
  roleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
  },
  iconBtn: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: TouchTarget.min / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callBtn: {
    backgroundColor: colors.primarySoft,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  pendingIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  ready: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: colors.successSoft,
  },
}));
