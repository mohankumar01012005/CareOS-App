import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { EVERYONE, listChats, listMessages, markChatRead, type ChatList } from '@/api/chat.api';
import { dismissChatNotifications } from '@/features/notifications/device';
import { saveEntry } from '@/features/outbox/outbox';
import { useMyEntries } from '@/features/outbox/store';
import { useSessionStore } from '@/store/session-store';

import { toBubbles } from './bubbles';
import type { LocalChatFile } from './files';
import { closeChat, openChat } from './open-chat';

export const chatKeys = {
  all: (circleId: string) => ['chat', circleId] as const,
  list: (circleId: string) => ['chat', circleId, 'list'] as const,
  messages: (circleId: string, chatWith: string) => ['chat', circleId, 'with', chatWith] as const,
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
  return { ...query, bubbles, lastFromOthers };
}

/** Kept on the phone and sent later when there is no internet, like doses and notes. */
export function sendChat(circleId: string, chatWith: string, text: string, file?: LocalChatFile) {
  // A refused message stays in the chat as "Not sent"; there is nothing more to say here.
  return saveEntry(circleId, 'chat', { chatWith, text, file }).catch(() => undefined);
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
