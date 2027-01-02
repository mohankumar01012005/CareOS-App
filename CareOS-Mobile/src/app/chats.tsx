import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { ChatSummary } from '@/api/chat.api';
import { getErrorMessageKey } from '@/api/errors';
import { JoinCallBar } from '@/components/calls/JoinCallBar';
import { ChatPicture } from '@/components/chat/ChatPicture';
import { ContactPopup } from '@/components/chat/ContactPopup';
import { UnreadBadge } from '@/components/chat/UnreadBadge';
import { AppText, EmptyState, ErrorState, Icon, LoadingState, Notice, Screen, TopBar } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { messageLabel } from '@/features/chat/file-label';
import { useChats } from '@/features/chat/use-chat';
import { useCallsAvailable } from '@/features/calls/use-calls';
import { useActiveCircle } from '@/features/circles/use-circles';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';
import { dayTime } from '@/utils/date-labels';

const AVATAR = 52;

/** Everyone in the care group: one chat for all, and one with each person. */
export default function ChatsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const calls = useCallsAvailable();
  const chats = useChats(circle?.id ?? '');
  const patient = circle?.careRecipient?.fullName ?? '';
  const [looking, setLooking] = useState<ChatSummary | null>(null);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  let body;
  if (!chats.data) {
    body = chats.isError ? (
      <ErrorState message={t(getErrorMessageKey(chats.error))} onRetry={() => chats.refetch()} retrying={chats.isFetching} />
    ) : (
      <LoadingState />
    );
  } else {
    const list = chats.data.chats.filter((c) => c.active || c.lastMessage);
    body = list.length ? (
      <>
        <Notice tone="info" message={t('chat.emergency')} />
        <Appear style={styles.card}>
          {list.map((c, i) => (
            <ChatRow key={c.with} chat={c} patient={patient} divider={i > 0} onPicture={() => setLooking(c)} />
          ))}
        </Appear>
      </>
    ) : (
      <EmptyState
        icon="family"
        title={t('chat.nobodyTitle')}
        message={t('chat.nobody')}
        actionLabel={can.manageMembers ? t('members.invite') : undefined}
        onAction={() => router.push('/circle/members')}
      />
    );
  }

  return (
    <>
      <Screen
        header={
          <TopBar
            title={t('chat.title')}
            onBack={goBack}
            right={
              <View style={styles.right}>
                {calls ? (
                  <Pressable onPress={() => router.push('/calls')} accessibilityRole="button" accessibilityLabel={t('calls.title')} style={styles.star}>
                    <Icon name="call" size={26} color="primary" />
                  </Pressable>
                ) : null}
                <Pressable onPress={() => router.push('/starred')} accessibilityRole="button" accessibilityLabel={t('chat.stars.title')} style={styles.star}>
                  <Icon name="star" size={26} color="warning" />
                </Pressable>
              </View>
            }
          />
        }
        refreshControl={<PullRefresh refreshing={chats.isRefetching} onRefresh={() => void chats.refetch()} colors={[colors.primary]} />}>
        <JoinCallBar />
        {body}
      </Screen>
      <ContactPopup chat={looking} onClose={() => setLooking(null)} />
    </>
  );
}

function ChatRow({ chat, patient, divider, onPicture }: { chat: ChatSummary; patient: string; divider: boolean; onPicture: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const myId = useSessionStore((s) => s.user?.id);
  const everyone = chat.name === null;
  const name = chat.name ?? t('chat.everyone');
  const last = chat.lastMessage;
  const about = everyone ? t('chat.everyoneHint', { patient }) : chat.role ? t(`roles.${chat.role}`) : t('chat.left');
  const from = last?.sender.id === myId ? t('chat.me') : everyone ? last?.sender.name : null;
  const preview = last ? [from, messageLabel(t, last)].filter(Boolean).join(': ') : t('chat.start');

  return (
    <View style={[styles.line, divider && styles.divider]}>
      <Pressable onPress={onPicture} accessibilityRole="button" accessibilityLabel={t('chat.contact.photoOf', { name })} style={styles.picture}>
        <ChatPicture name={name} photo={chat.profilePhoto} everyone={everyone} size={AVATAR} />
      </Pressable>
      <Pressable
        onPress={() => router.push({ pathname: '/chat/[id]', params: { id: chat.with } })}
        accessibilityRole="button"
        accessibilityLabel={[name, about, chat.unread ? t('chat.unread', { n: chat.unread }) : null, preview].filter(Boolean).join(', ')}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.flex}>
          <AppText variant="label" numberOfLines={1}>
            {name}
          </AppText>
          <AppText variant="small" color="textSecondary" numberOfLines={1}>
            {about}
          </AppText>
          <AppText variant={chat.unread ? 'labelMd' : 'small'} color={chat.unread ? 'text' : 'textSecondary'} numberOfLines={1}>
            {preview}
          </AppText>
          {last ? (
            <AppText variant="small" color="textSecondary">
              {dayTime(t, last.createdAt)}
            </AppText>
          ) : null}
        </View>
        <UnreadBadge count={chat.unread} max={99} />
        <Icon name="chevronRight" size={22} color="textSecondary" />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  right: {
    flexDirection: 'row',
  },
  card: {
    ...cardSurface(colors),
    overflow: 'hidden',
  },
  line: {
    flexDirection: 'row',
  },
  picture: {
    justifyContent: 'center',
    paddingLeft: Spacing.md,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  star: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
}));
