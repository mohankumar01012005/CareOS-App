import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  changeMessage,
  deleteMessage,
  EVERYONE,
  getMessageInfo,
  listChatFiles,
  listChats,
  listMessages,
  listStarred,
  markChatRead,
  type ChatList,
  type ChatMessage,
  type MessagePage,
} from '@/api/chat.api';
import { dismissChatNotifications } from '@/features/notifications/device';
import { saveEntry } from '@/features/outbox/outbox';
import { useMyEntries, type Jobs } from '@/features/outbox/store';
import { queryClient as cache } from '@/lib/query-client';
import { useSessionStore } from '@/store/session-store';

import { toBubbles } from './bubbles';
import { closeChat, openChat } from './open-chat';

export const chatKeys = {
  all: (circleId: string) => ['chat', circleId] as const,
  list: (circleId: string) => ['chat', circleId, 'list'] as const,
  messages: (circleId: string, chatWith: string) => ['chat', circleId, 'with', chatWith] as const,
  info: (circleId: string, messageId: string) => ['chat', circleId, 'info', messageId] as const,
  files: (circleId: string, chatWith: string) => ['chat', circleId, 'files', chatWith] as const,
  starred: (circleId: string) => ['chat', circleId, 'starred'] as const,
};

/** All chats of this patient's group with their unread numbers. Live updates load it again when needed. */
export function useChats(circleId: string) {
  return useQuery({ queryKey: chatKeys.list(circleId), queryFn: () => listChats(circleId), enabled: !!circleId });
}

export function useMessages(circleId: string, chatWith: string) {
  const myId = useSessionStore((s) => s.user?.id);
  const entries = useMyEntries(circleId);
  const query = useInfiniteQuery({
    queryKey: chatKeys.messages(circleId, chatWith),
    queryFn: ({ pageParam }) => listMessages(circleId, chatWith, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => (page.hasMore ? page.messages.at(-1)?.id : undefined),
    enabled: !!circleId && !!chatWith,
    staleTime: 0, // look for new messages each time the chat is opened
  });
  const { data } = query;
  const saved = useMemo(() => data?.pages.flatMap((p) => p.messages) ?? [], [data]);
  const bubbles = useMemo(() => toBubbles(saved, entries, chatWith, myId, chatWith === EVERYONE), [saved, entries, chatWith, myId]);
  /** The newest message somebody else wrote: reading it means everything is read. */
  const lastFromOthers = saved.find((m) => m.sender.id !== myId)?.id;
  return { ...query, bubbles, lastFromOthers, pinned: data?.pages[0]?.pinned ?? [] };
}

/** Kept on the phone and sent later when there is no internet, like doses and notes. */
export function sendChat(circleId: string, message: Jobs['chat']) {
  // A refused message stays in the chat as "Not sent"; there is nothing more to say here.
  return saveEntry(circleId, 'chat', message).catch(() => undefined);
}

/** When a message reached and was seen by whom. */
export function useMessageInfo(circleId: string, chatWith: string, messageId: string) {
  return useQuery({ queryKey: chatKeys.info(circleId, messageId), queryFn: () => getMessageInfo(circleId, chatWith, messageId), staleTime: 0 });
}

/** Photos, videos and documents of one chat. */
export function useChatFiles(circleId: string, chatWith: string) {
  return useInfiniteQuery({
    queryKey: chatKeys.files(circleId, chatWith),
    queryFn: ({ pageParam }) => listChatFiles(circleId, chatWith, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => (page.hasMore ? page.messages.at(-1)?.id : undefined),
    enabled: !!circleId && !!chatWith,
    staleTime: 0,
  });
}

export function useStarred(circleId: string) {
  return useQuery({ queryKey: chatKeys.starred(circleId), queryFn: () => listStarred(circleId), enabled: !!circleId, staleTime: 0 });
}

export type MessageChange = { starred: boolean } | { pinned: boolean } | { reaction: string | null } | { deleteFor: 'me' | 'everyone' };

const DELETED = { deleted: true, text: '', file: null, shared: null, replyTo: null, forwarded: false, pinned: false, starred: false, reactions: [] };

/**
 * Star, pin, react or delete. The chat shows it at once; if the server cannot be reached or says no, it goes back
 * to how it was and this throws. Not kept for later like messages are: it must be clear whether it is deleted.
 */
export async function editMessage(circleId: string, chatWith: string, messageId: string, change: MessageChange) {
  const key = chatKeys.messages(circleId, chatWith);
  const me = useSessionStore.getState().user;
  await cache.cancelQueries({ queryKey: key });
  const before = cache.getQueryData<InfiniteData<MessagePage>>(key);
  const edit = (m: ChatMessage): ChatMessage[] => {
    if (m.id !== messageId) return [m];
    if ('reaction' in change) {
      const others = (m.reactions ?? []).filter((r) => r.id !== me?.id);
      return [{ ...m, reactions: change.reaction && me ? [...others, { emoji: change.reaction, id: me.id, name: me.name }] : others }];
    }
    if (!('deleteFor' in change)) return [{ ...m, ...change }];
    return change.deleteFor === 'me' ? [] : [{ ...m, ...DELETED }];
  };
  cache.setQueryData<InfiniteData<MessagePage>>(key, (old) => {
    if (!old) return old;
    const pages = old.pages.map((p) => ({ ...p, messages: p.messages.flatMap(edit) }));
    const pinned = (pages[0]?.pinned ?? []).flatMap(edit).filter((m) => m.pinned);
    const added = 'pinned' in change && change.pinned ? pages.flatMap((p) => p.messages).filter((m) => m.id === messageId) : [];
    return { ...old, pages: pages.map((p, i) => (i ? p : { ...p, pinned: [...added, ...pinned.filter((m) => m.id !== added[0]?.id)] })) };
  });
  try {
    if ('deleteFor' in change) await deleteMessage(circleId, chatWith, messageId, change.deleteFor);
    else await changeMessage(circleId, chatWith, messageId, change);
  } catch (error) {
    cache.setQueryData(key, before);
    throw error;
  } finally {
    void cache.invalidateQueries({ queryKey: chatKeys.all(circleId) });
  }
}

/** While the chat is really on the screen: no push for it, and what arrives counts as read. */
export function useReading(circleId: string, chatWith: string, lastFromOthers?: string) {
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const [awake, setAwake] = useState(AppState.currentState !== 'background');
  const marked = useRef<string | null>(null);
  const reading = focused && awake && !!circleId;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAwake(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!reading) return;
    openChat(circleId, chatWith);
    void dismissChatNotifications(circleId, chatWith);
    return closeChat;
  }, [reading, circleId, chatWith]);

  useEffect(() => {
    const key = `${circleId}|${chatWith}|${lastFromOthers}`;
    if (!reading || !lastFromOthers || marked.current === key) return;
    marked.current = key;
    markChatRead(circleId, chatWith, lastFromOthers)
      .then(() =>
        queryClient.setQueryData<ChatList>(chatKeys.list(circleId), (old) => {
          if (!old) return old;
          const read = old.chats.find((c) => c.with === chatWith)?.unread ?? 0;
          return { unreadCount: old.unreadCount - read, chats: old.chats.map((c) => (c.with === chatWith ? { ...c, unread: 0 } : c)) };
        }),
      )
      .catch(() => {
        marked.current = null; // without internet: again with the next message or the next time it is opened
      });
  }, [reading, circleId, chatWith, lastFromOthers, queryClient]);
}
