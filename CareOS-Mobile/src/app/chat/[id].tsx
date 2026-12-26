import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Keyboard, KeyboardAvoidingView, View, type ViewInstance } from 'react-native';

import { EVERYONE } from '@/api/chat.api';
import { getErrorMessageKey } from '@/api/errors';
import { Composer } from '@/components/chat/Composer';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { AppText, EmptyState, ErrorState, LoadingState, Notice, TopBar } from '@/components/ui';
import { SafeArea } from '@/components/ui/SafeArea';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { sendChat, useChats, useMessages, useReading } from '@/features/chat/use-chat';
import { useActiveCircle } from '@/features/circles/use-circles';
import { makeStyles, useColors } from '@/hooks/use-theme';

/** One chat: with everyone in the care group (`all`), or private with one person (their user id). */
export default function ChatScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { circle } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const chat = useChats(circleId).data?.chats.find((c) => c.with === id);
  const { bubbles, lastFromOthers, ...messages } = useMessages(circleId, id);
  useReading(circleId, id, lastFromOthers);

  // The "No internet" bar pushes this page down; the keyboard has to know by how much.
  const root = useRef<ViewInstance>(null);
  const [top, setTop] = useState(0);

  // Small phones have little room above the keyboard: the messages get all of it.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const subs = [Keyboard.addListener('keyboardDidShow', () => setTyping(true)), Keyboard.addListener('keyboardDidHide', () => setTyping(false))];
    return () => subs.forEach((s) => s.remove());
  }, []);

  const everyone = id === EVERYONE;
  const name = everyone ? t('chat.everyone') : (chat?.name ?? '');
  const about = everyone ? t('chat.everyoneReads') : chat?.active ? t('chat.privateReads', { name }) : '';
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/chats'));

  let body;
  if (bubbles.length) {
    body = (
      <FlatList
        inverted
        data={bubbles}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => <MessageBubble message={item} circleId={circleId} chatWith={id} />}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (messages.hasNextPage && !messages.isFetchingNextPage) void messages.fetchNextPage();
        }}
        ListFooterComponent={messages.isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={styles.older} /> : undefined}
      />
    );
  } else if (messages.isPending) {
    body = <LoadingState />;
  } else if (messages.isError && !messages.data) {
    body = <ErrorState message={t(getErrorMessageKey(messages.error))} onRetry={() => messages.refetch()} retrying={messages.isFetching} />;
  } else {
    body = <EmptyState icon="chat" title={t('chat.emptyTitle')} message={t('chat.empty')} />;
  }

  return (
    <View ref={root} style={styles.flex} onLayout={() => root.current?.measureInWindow((_x, y) => setTop(y))}>
      <SafeArea style={styles.page}>
        <TopBar title={name} onBack={goBack} />
        <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={top} style={styles.flex}>
          {about && !typing ? (
            <AppText variant="small" color="textSecondary" align="center" style={styles.about}>
              {about}
            </AppText>
          ) : null}
          <View style={styles.flex}>{body}</View>
          {chat && !chat.active ? (
            <View style={styles.closed}>
              <Notice tone="info" message={t(everyone ? 'chat.nobodyTitle' : 'chat.left')} />
            </View>
          ) : (
            <Composer to={name} onSend={(text) => void sendChat(circleId, id, text)} onSendFile={(file) => void sendChat(circleId, id, '', file)} />
          )}
        </KeyboardAvoidingView>
      </SafeArea>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  about: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  list: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  older: {
    padding: Spacing.lg,
  },
  closed: {
    padding: Spacing.lg,
  },
}));
