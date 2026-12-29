import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { SharedItem } from '@/api/chat.api';
import { getErrorMessageKey } from '@/api/errors';
import { BottomSheet, Button, ErrorState, LoadingState, Notice } from '@/components/ui';
import { sharedLabel } from '@/features/chat/shared';
import { sendChat, useChats } from '@/features/chat/use-chat';
import { useActiveCircle } from '@/features/circles/use-circles';

import { ChatPicker } from './ChatPicker';
import { SharedCard } from './SharedCard';

/** `share(item)` asks which chats it goes to; draw `shareSheet` somewhere on the page. */
export function useShareInChat() {
  const { t } = useTranslation();
  const circleId = useActiveCircle().circle?.id ?? '';
  const [item, setItem] = useState<SharedItem | null>(null);
  const [to, setTo] = useState<string[]>([]);

  const share = (next: SharedItem) => {
    setTo([]);
    setItem(next);
  };
  const close = () => setItem(null);
  const send = () => {
    if (!item) return;
    for (const chatWith of to) void sendChat(circleId, { chatWith, text: sharedLabel(t, item), share: item });
    close();
    // Like in WhatsApp: the chat opens, so it is clear that it was sent.
    if (to.length === 1) router.push({ pathname: '/chat/[id]', params: { id: to[0] } });
    else router.push('/chats');
  };

  const shareSheet = (
    <BottomSheet
      visible={!!item}
      title={t('chat.share.title')}
      onClose={close}
      footer={<Button title={t('chat.actions.forwardSend', { n: to.length })} icon="send" disabled={!to.length} onPress={send} />}>
      {item ? (
        <>
          <SharedCard shared={item} still />
          <Chats circleId={circleId} to={to} onChange={setTo} />
        </>
      ) : null}
    </BottomSheet>
  );
  return { share, shareSheet };
}

function Chats({ circleId, to, onChange }: { circleId: string; to: string[]; onChange: (to: string[]) => void }) {
  const { t } = useTranslation();
  const chats = useChats(circleId);
  if (!chats.data) {
    return chats.isError ? (
      <ErrorState message={t(getErrorMessageKey(chats.error))} onRetry={() => chats.refetch()} retrying={chats.isFetching} />
    ) : (
      <LoadingState />
    );
  }
  const active = chats.data.chats.filter((c) => c.active);
  return active.length ? <ChatPicker chats={active} to={to} onChange={onChange} /> : <Notice tone="info" message={t('chat.nobody')} />;
}
