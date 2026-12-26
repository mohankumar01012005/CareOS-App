import { create } from 'zustand';

/** The chat on the screen right now: new messages show there by themselves, so the phone stays quiet for it. */
export const useOpenChat = create<{ circleId: string; chatWith: string } | { circleId: null; chatWith: null }>(() => ({
  circleId: null,
  chatWith: null,
}));

export const openChat = (circleId: string, chatWith: string) => useOpenChat.setState({ circleId, chatWith });
export const closeChat = () => useOpenChat.setState({ circleId: null, chatWith: null });

/** Is this push about the chat on the screen? */
export function isOpenChat(data: Record<string, unknown> | null | undefined) {
  const { circleId, chatWith } = useOpenChat.getState();
  return !!circleId && data?.type === 'CHAT_MESSAGE' && data.circleId === circleId && data.chatId === chatWith;
}
