import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Keyboard, KeyboardAvoidingView, View, type FlatListInstance, type TextInputInstance, type ViewInstance } from 'react-native';

import { EVERYONE, type SharedItem } from '@/api/chat.api';
import { getErrorMessageKey } from '@/api/errors';
import { CallButtons } from '@/components/calls/CallButtons';
import { JoinCallBar } from '@/components/calls/JoinCallBar';
import { Composer } from '@/components/chat/Composer';
import { ChatPicture } from '@/components/chat/ChatPicture';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { MessageSheet, type OpenMessage } from '@/components/chat/MessageSheet';
import { PinnedBar } from '@/components/chat/PinnedBar';
import { AppText, EmptyState, ErrorState, LoadingState, Notice, Toast, TopBar } from '@/components/ui';
import { SafeArea } from '@/components/ui/SafeArea';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { toQuote, type Bubble } from '@/features/chat/bubbles';
import { sharedLabel } from '@/features/chat/shared';
import { editMessage, sendChat, useChats, useMessages, useReading, type MessageChange } from '@/features/chat/use-chat';
import type { LocalChatFile } from '@/features/chat/files';
import { useActiveCircle } from '@/features/circles/use-circles';
import { makeStyles, useColors } from '@/hooks/use-theme';

/** Do not load more pages than this to find an old message. */
const MAX_PAGES = 10;
const LIT_MS = 2500;

/** One chat: with everyone in the care group (`all`), or private with one person (their user id). `message`: go to this one. */
export default function ChatScreen() {
  const { id, message } = useLocalSearchParams<{ id: string; message?: string }>();
  // A push can switch to another chat: an answer that was started must not go there.
  return <Chat key={`${id}|${message}`} id={id} message={message} />;
}

function Chat({ id, message }: { id: string; message?: string }) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const chats = useChats(circleId).data?.chats ?? [];
  const chat = chats.find((c) => c.with === id);
  const { bubbles, lastFromOthers, pinned, ...messages } = useMessages(circleId, id);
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

  const [sheet, setSheet] = useState<OpenMessage | null>(null);
  const [replyTo, setReplyTo] = useState<Bubble | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const input = useRef<TextInputInstance>(null);
  const hold = (m: Bubble) => {
    Keyboard.dismiss();
    setSheet({ message: m, step: 'menu' });
  };

  const showReactions = (m: Bubble) => {
    Keyboard.dismiss();
    setSheet({ message: m, step: 'reactions' });
  };

  // Going to a message: older pages are loaded until it is there.
  const list = useRef<FlatListInstance>(null);
  const [target, setTarget] = useState(message ?? null);
  const [lit, setLit] = useState<string | null>(null);
  const { hasNextPage, isFetching, isError, fetchNextPage } = messages;
  const index = target ? bubbles.findIndex((m) => m.id === target) : -1;
  const pages = messages.data?.pages.length ?? 0;
  useEffect(() => {
    if (!target || (index < 0 && isFetching)) return;
    if (index < 0 && hasNextPage && !isError && pages < MAX_PAGES) {
      void fetchNextPage();
      return;
    }
    // After this drawing, so the list knows the message.
    const timer = setTimeout(() => {
      setTarget(null);
      if (index < 0) return setToast(t(hasNextPage && !isError ? 'chat.far' : 'errors.messageGone'));
      setLit(target);
      list.current?.scrollToIndex({ index, viewPosition: 0.5 });
    });
    return () => clearTimeout(timer);
  }, [target, index, isFetching, hasNextPage, isError, pages, fetchNextPage, t]);
  useEffect(() => {
    if (!lit) return;
    const timer = setTimeout(() => setLit(null), LIT_MS);
    return () => clearTimeout(timer);
  }, [lit]);

  const send = (text: string, more?: { file?: LocalChatFile; share?: SharedItem }) => {
    void sendChat(circleId, { chatWith: id, text, ...more, replyTo: replyTo ? toQuote(replyTo) : undefined });
    setReplyTo(null);
  };
  const reply = (m: Bubble) => {
    setSheet(null);
    setReplyTo(m);
    // Once the sheet is gone, else Android gives the keyboard to nobody. After a swipe there is no sheet.
    const type = () => {
      // The keyboard was put away but the box still has the cursor: Android would not bring it back.
      if (!Keyboard.isVisible()) input.current?.blur();
      input.current?.focus();
    };
    setTimeout(type, sheet ? 350 : 0);
  };
  const forward = ({ id: messageId, text, file, shared, fileFrom }: Bubble, to: string[]) => {
    setSheet(null);
    const from = { from: fileFrom?.chatWith ?? id, messageId: fileFrom?.id ?? messageId };
    for (const chatWith of to) void sendChat(circleId, { chatWith, text, forward: { ...from, file: file ?? undefined, shared: shared ?? undefined } });
    setToast(t('chat.actions.forwardDone'));
  };
  const change = async (m: Bubble, what: MessageChange) => {
    setSheet(null);
    if ('deleteFor' in what && replyTo?.id === m.id) setReplyTo(null);
    try {
      await editMessage(circleId, id, m.id, what);
    } catch (error) {
      setToast(t(getErrorMessageKey(error)));
    }
  };

  const everyone = id === EVERYONE;
  const name = everyone ? t('chat.everyone') : (chat?.name ?? '');
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/chats'));

  let body;
  if (bubbles.length) {
    body = (
      <FlatList
        ref={list}
        inverted
        data={bubbles}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => <MessageBubble message={item} circleId={circleId} chatWith={id} lit={item.id === lit} canReply={!!chat?.active} onHold={hold} onReply={reply} onReactions={showReactions} onOpenQuote={setTarget} />}
        extraData={`${lit}|${chat?.active}`}
        onScrollToIndexFailed={({ index: to, averageItemLength }) => {
          // Not drawn yet: go near it, then try again.
          list.current?.scrollToOffset({ offset: averageItemLength * to, animated: false });
          setTimeout(() => list.current?.scrollToIndex({ index: to, viewPosition: 0.5 }), 100);
        }}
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
        <TopBar
          title={name}
          onBack={goBack}
          onTitlePress={() => {
            Keyboard.dismiss();
            router.push({ pathname: '/contact/[id]', params: { id } });
          }}
          titleLabel={t('chat.contact.open', { name })}
          left={name ? <ChatPicture name={name} photo={chat?.profilePhoto} everyone={everyone} size={44} /> : null}
          right={name && chat?.active ? <CallButtons chatWith={id} name={name} photo={chat.profilePhoto} /> : null}
        />
        {everyone ? <JoinCallBar /> : null}
        {typing ? null : <PinnedBar messages={pinned} onOpen={setTarget} />}
        <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={top} style={styles.flex}>
          {everyone && !typing ? (
            <AppText variant="small" color="textSecondary" align="center" style={styles.about}>
              {t('chat.everyoneReads')}
            </AppText>
          ) : null}
          <View style={styles.flex}>{body}</View>
          {chat && !chat.active ? (
            <View style={styles.closed}>
              <Notice tone="info" message={t(everyone ? 'chat.nobodyTitle' : 'chat.left')} />
            </View>
          ) : (
            <Composer
              ref={input}
              to={name}
              replyTo={replyTo && toQuote(replyTo)}
              onCancelReply={() => setReplyTo(null)}
              circleId={circleId}
              onSend={(text) => send(text)}
              onSendFile={(file) => send('', { file })}
              onShare={(share) => send(sharedLabel(t, share), { share })}
            />
          )}
        </KeyboardAvoidingView>
        <MessageSheet
          open={sheet}
          circleId={circleId}
          chatWith={id}
          chats={chats.filter((c) => c.active)}
          canReply={!!chat?.active}
          onStep={(step) => setSheet((old) => old && { ...old, step })}
          onReply={reply}
          onForward={forward}
          onChange={(m, what) => void change(m, what)}
          onClose={() => setSheet(null)}
        />
        <Toast visible={!!toast} message={toast ?? ''} okLabel={t('common.ok')} onClose={() => setToast(null)} bottom={Spacing.xl * 4} />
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
