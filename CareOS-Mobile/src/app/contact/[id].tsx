import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { EVERYONE, type ChatMessage } from '@/api/chat.api';
import type { CircleMember } from '@/api/circles.api';
import { getErrorMessageKey } from '@/api/errors';
import { useCallPerson } from '@/components/calls/CallButtons';
import { ChatFile } from '@/components/chat/ChatFile';
import { ChatPicture } from '@/components/chat/ChatPicture';
import { Action } from '@/components/chat/ContactPopup';
import { DetailsSection } from '@/components/circle/DetailsSection';
import { PhotoViewer } from '@/components/photo/PhotoViewer';
import { AppText, Button, EmptyState, ErrorState, Icon, LoadingState, Pill, Screen, TopBar, type IconName } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { ROLE_ICONS } from '@/constants/roles';
import { Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { useChatFiles, useChats } from '@/features/chat/use-chat';
import { lastActive } from '@/features/circles/last-active';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useCircleMembers } from '@/features/circles/use-members';
import { useTaskList } from '@/features/tasks/use-tasks';
import { makeStyles } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';
import { fullDate } from '@/utils/date-labels';
import { photoUri } from '@/utils/photo';
import { localDateString } from '@/utils/time';

const PHOTO = 128;

/** Who I am writing with: one person (their user id) or the whole group (`all`). Opened by a tap on the name in a chat. */
export default function ContactScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const chats = useChats(circleId);
  const members = useCircleMembers(circleId);
  const [full, setFull] = useState(false);

  const everyone = id === EVERYONE;
  const chat = chats.data?.chats.find((c) => c.with === id);
  const people = members.data?.members ?? [];
  const member = people.find((m) => m.user?.id === id);
  const { available, call, confirmDialog } = useCallPerson(id, everyone ? '' : (member?.user?.name ?? chat?.name ?? ''), member?.user?.profilePhoto);
  const canCall = available && (everyone ? !!chat?.active : !!member);
  const header = <TopBar title={t(everyone ? 'chat.contact.group' : 'chat.contact.title')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/chats'))} />;

  if (!everyone && !member && !chat) {
    const failed = [members, chats].find((q) => q.isError);
    return (
      <Screen header={header}>
        {failed ? (
          <ErrorState message={t(getErrorMessageKey(failed.error))} onRetry={() => failed.refetch()} retrying={failed.isFetching} />
        ) : members.data && chats.data ? (
          <EmptyState icon="person" title={t('chat.left')} message="" />
        ) : (
          <LoadingState />
        )}
      </Screen>
    );
  }

  const name = everyone ? t('chat.everyone') : (member?.user?.name ?? chat?.name ?? '');
  const photo = member?.user?.profilePhoto ?? chat?.profilePhoto;
  const uri = everyone ? null : photoUri(photo);
  const phone = member?.user?.phone;
  const active = lastActive(t, member?.user?.lastActiveAt);
  const label = t('chat.contact.photoOf', { name });

  return (
    <Screen header={header}>
      <View style={styles.top}>
        <Pressable
          onPress={uri ? () => setFull(true) : undefined}
          disabled={!uri}
          accessibilityRole={uri ? 'imagebutton' : 'image'}
          accessibilityLabel={uri ? `${label}, ${t('chat.files.openPhoto')}` : label}>
          <ChatPicture name={name} photo={photo} everyone={everyone} size={PHOTO} />
        </Pressable>
        <AppText variant="title" align="center" accessibilityRole="header">
          {name}
        </AppText>
        {everyone ? (
          <AppText color="textSecondary" align="center">
            {t('chat.everyoneHint', { patient: circle?.careRecipient?.fullName ?? '' })}
          </AppText>
        ) : null}
        {member ? (
          // The badge keeps to the left by itself; this puts it in the middle.
          <View>
            <Pill tone="primary" icon={ROLE_ICONS[member.role]} label={t(`roles.${member.role}`)} />
          </View>
        ) : null}
        {active ? <AppText color={active.online ? 'onSuccessSoft' : 'textSecondary'}>{active.label}</AppText> : null}
        {/* Only when it is really known, not while loading. */}
        {members.data && !everyone && !member ? <AppText color="textSecondary">{t('chat.left')}</AppText> : null}
      </View>

      <Appear style={styles.actions}>
        {/* Back to the chat this was opened from, or to a new one. */}
        <Action icon="chat" label={t('chat.contact.message')} onPress={() => router.dismissTo({ pathname: '/chat/[id]', params: { id } })} />
        {canCall ? <Action icon="call" label={t('calls.voice')} onPress={() => call(false)} /> : null}
        {canCall ? <Action icon="video" label={t('calls.video')} onPress={() => call(true)} /> : null}
        {phone ? <Action icon={canCall ? 'dialpad' : 'call'} label={t(canCall ? 'calls.byPhone' : 'chat.contact.call')} onPress={() => void Linking.openURL(`tel:${phone}`)} /> : null}
      </Appear>

      {member ? (
        <DetailsSection icon="person" title={t('chat.contact.details')}>
          <Fact label={t('chat.contact.phone')} value={phone ?? t('profile.noPhone')} />
          {member.joinedAt ? <Fact label={t('chat.contact.since')} value={fullDate(t, new Date(member.joinedAt))} /> : null}
        </DetailsSection>
      ) : null}
      {member ? <Work circleId={circleId} userId={id} /> : null}
      {everyone && people.length ? <People people={people} /> : null}

      <Files circleId={circleId} chatWith={id} />

      <Appear style={styles.card}>
        <Row icon="star" label={t('chat.stars.title')} onPress={() => router.push({ pathname: '/starred', params: { only: id } })} />
        {member?.role === 'CARE_RECEIVER' ? <Row icon="health" label={t('patientDetails.title')} onPress={() => router.push('/circle/patient')} /> : null}
        {member?.role === 'PAID_DOCTOR' ? <Row icon="appointment" label={t('visits.title')} onPress={() => router.push('/visits')} /> : null}
        {member && can.manageMembers && member.role !== 'MAIN_CARETAKER' ? (
          <Row icon="edit" label={t('chat.contact.manage')} onPress={() => router.push({ pathname: '/circle/members', params: { manage: id } })} />
        ) : null}
        {everyone ? <Row icon="family" label={t(can.manageMembers ? 'members.invite' : 'members.title')} onPress={() => router.push('/circle/members')} /> : null}
      </Appear>
      {confirmDialog}
      <PhotoViewer source={uri ? { uri } : null} label={label} visible={full} onClose={() => setFull(false)} />
    </Screen>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="small" color="textSecondary">
        {label}
      </AppText>
      <AppText variant="bodyStrong">{value}</AppText>
    </View>
  );
}

function Row({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Icon name={icon} size={24} color="primary" />
      <AppText variant="label" style={styles.flex}>
        {label}
      </AppText>
      <Icon name="chevronRight" size={22} color="textSecondary" />
    </Pressable>
  );
}

/** What this person has to do today, only when there is something. */
function Work({ circleId, userId }: { circleId: string; userId: string }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const tasks = useTaskList(circleId, { tab: 'today', date: localDateString(new Date()), assignedTo: userId }).data;
  if (!tasks?.length) return null;
  return (
    <DetailsSection icon="tasks" title={t('chat.contact.work')}>
      {tasks.map((task) => {
        const done = task.status === 'COMPLETED';
        return (
          <Pressable
            key={task.id}
            onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}
            accessibilityRole="button"
            accessibilityLabel={[task.title, done ? t('tasks.tabs.completed') : null].filter(Boolean).join(', ')}
            style={styles.item}>
            <Icon name={done ? 'check' : 'unchecked'} size={24} color={done ? 'success' : 'warning'} />
            <AppText style={styles.flex}>{task.title}</AppText>
          </Pressable>
        );
      })}
    </DetailsSection>
  );
}

function People({ people }: { people: CircleMember[] }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const myId = useSessionStore((s) => s.user?.id);
  return (
    <DetailsSection icon="group" title={t('chat.contact.people', { n: people.length })}>
      {people.map((m) => {
        const userId = m.user?.id;
        const name = m.user?.name ?? t('members.unknown');
        const isMe = userId === myId;
        const shown = isMe ? t('members.you', { name }) : name;
        const role = t(`roles.${m.role}`);
        return (
          <Pressable
            key={m.id}
            disabled={isMe || !userId}
            onPress={() => userId && router.push({ pathname: '/contact/[id]', params: { id: userId } })}
            accessibilityRole={isMe ? undefined : 'button'}
            accessibilityLabel={`${shown}, ${role}`}
            style={styles.item}>
            <ChatPicture name={name} photo={m.user?.profilePhoto} everyone={false} size={44} />
            <View style={styles.flex}>
              <AppText variant="label">{shown}</AppText>
              <AppText variant="small" color="textSecondary">
                {role}
              </AppText>
            </View>
            {isMe ? null : <Icon name="chevronRight" size={22} color="textSecondary" />}
          </Pressable>
        );
      })}
    </DetailsSection>
  );
}

/** What was shared in this chat: photos and videos as squares, documents by name. */
function Files({ circleId, chatWith }: { circleId: string; chatWith: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const files = useChatFiles(circleId, chatWith);
  const all = files.data?.pages.flatMap((p) => p.messages) ?? [];
  const draw = (m: ChatMessage, small: boolean) => (m.file ? <ChatFile key={m.id} circleId={circleId} chatWith={chatWith} id={m.id} file={m.file} small={small} /> : null);
  const documents = all.filter((m) => m.file?.kind === 'DOCUMENT');
  const pictures = all.filter((m) => m.file?.kind !== 'DOCUMENT');

  let body;
  if (!files.data) {
    body = files.isError ? <ErrorState message={t(getErrorMessageKey(files.error))} onRetry={() => files.refetch()} retrying={files.isFetching} /> : <LoadingState />;
  } else if (!all.length) {
    body = <AppText color="textSecondary">{t('chat.contact.noFiles')}</AppText>;
  } else {
    body = (
      <>
        {pictures.length ? <View style={styles.grid}>{pictures.map((m) => draw(m, true))}</View> : null}
        {documents.map((m) => draw(m, false))}
        {files.hasNextPage ? <Button title={t('chat.contact.more')} variant="secondary" loading={files.isFetchingNextPage} onPress={() => void files.fetchNextPage()} /> : null}
      </>
    );
  }
  return (
    <DetailsSection icon="photo" title={t('chat.contact.files')}>
      {body}
    </DetailsSection>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  top: { alignItems: 'center', gap: Spacing.sm },
  actions: { ...cardSurface(colors), flexDirection: 'row', overflow: 'hidden' },
  card: { ...cardSurface(colors), overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: TouchTarget.min + 8, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  pressed: { backgroundColor: colors.surfaceMuted },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: TouchTarget.min },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
}));
