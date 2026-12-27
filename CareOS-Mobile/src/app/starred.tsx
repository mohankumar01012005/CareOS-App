import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { changeMessage } from '@/api/chat.api';
import { getErrorMessageKey } from '@/api/errors';
import { AppText, EmptyState, ErrorState, Icon, LoadingState, Screen, Toast, TopBar } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { messageLabel } from '@/features/chat/file-label';
import { chatKeys, useChats, useStarred } from '@/features/chat/use-chat';
import { useActiveCircle } from '@/features/circles/use-circles';
import { makeStyles } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';
import { dayTime } from '@/utils/date-labels';

/** My starred messages of all chats, or only of the chat `only`. A tap opens the chat at that message; the star takes it off this page. */
export default function StarredScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const circleId = useActiveCircle().circle?.id ?? '';
  const myId = useSessionStore((s) => s.user?.id);
  const chats = useChats(circleId).data?.chats;
  const starred = useStarred(circleId);
  const { only } = useLocalSearchParams<{ only?: string }>();
  const messages = starred.data?.messages.filter((m) => !only || m.with === only);
  const [problem, setProblem] = useState<string | null>(null);

  const unstar = async (chatWith: string, id: string) => {
    try {
      await changeMessage(circleId, chatWith, id, { starred: false });
      await queryClient.invalidateQueries({ queryKey: chatKeys.all(circleId) });
    } catch (error) {
      setProblem(t(getErrorMessageKey(error)));
    }
  };

  let body;
  if (!messages) {
    body = starred.isError ? (
      <ErrorState message={t(getErrorMessageKey(starred.error))} onRetry={() => starred.refetch()} retrying={starred.isFetching} />
    ) : (
      <LoadingState />
    );
  } else if (!messages.length) {
    body = <EmptyState icon="star" title={t('chat.stars.empty')} message={t('chat.stars.hint')} />;
  } else {
    body = messages.map((m) => {
      const from = m.sender.id === myId ? t('chat.me') : m.sender.name;
      const chat = m.with === 'all' ? t('chat.everyone') : chats?.find((c) => c.with === m.with)?.name;
      const where = chat && chat !== from ? `${from} › ${chat}` : from;
      const text = messageLabel(t, m);
      return (
        <View key={m.id} style={styles.card}>
          <Pressable
            onPress={() => router.push({ pathname: '/chat/[id]', params: { id: m.with, message: m.id } })}
            accessibilityRole="button"
            accessibilityLabel={`${where}, ${text}`}
            style={styles.open}>
            <AppText variant="labelSm" color="primary">
              {where}
            </AppText>
            <AppText numberOfLines={4}>{text}</AppText>
            <AppText variant="small" color="textSecondary">
              {dayTime(t, m.createdAt)}
            </AppText>
          </Pressable>
          <Pressable
            onPress={() => void unstar(m.with, m.id)}
            accessibilityRole="button"
            accessibilityLabel={t('chat.actions.unstar')}
            style={styles.star}>
            <Icon name="star" size={26} color="warning" />
          </Pressable>
        </View>
      );
    });
  }

  return (
    <View style={styles.flex}>
      <Screen header={<TopBar title={t('chat.stars.title')} />}>{body}</Screen>
      <Toast visible={!!problem} message={problem ?? ''} okLabel={t('common.ok')} onClose={() => setProblem(null)} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  card: { ...cardSurface(colors), flexDirection: 'row', alignItems: 'center' },
  open: { flex: 1, gap: Spacing.xs, padding: Spacing.md },
  star: { width: TouchTarget.min + 8, minHeight: TouchTarget.min + 8, alignItems: 'center', justifyContent: 'center' },
}));
