import type { Role } from '@/constants/roles';

import { apiRequest } from './client';

/** The chat with the whole care group. Other chats are named by the user id of the other person. */
export const EVERYONE = 'all';

export type ChatMessage = {
  id: string;
  text: string;
  sender: { id: string | null; name: string | null };
  createdAt: string;
  /** Only on my own messages. In the group it is true for everybody. */
  status?: 'SENT' | 'DELIVERED' | 'SEEN';
};

export type ChatSummary = {
  with: string;
  /** Null for everyone. */
  name: string | null;
  profilePhoto: string | null;
  role: Role | null;
  /** False: this person left the group, or there is nobody else yet. */
  active: boolean;
  lastMessage: ChatMessage | null;
  unread: number;
};

export type ChatList = { chats: ChatSummary[]; unreadCount: number };
export type MessagePage = { messages: ChatMessage[]; hasMore: boolean };

const base = (circleId: string) => `/api/care-circles/${circleId}/chat`;

/** GET .../chat: everyone first, then each person. */
export function listChats(circleId: string) {
  return apiRequest<ChatList>(base(circleId));
}

/** GET .../chat/:with/messages: newest first, 30 at a time; `before` is the oldest message already here. */
export function listMessages(circleId: string, chatWith: string, before?: string) {
  return apiRequest<MessagePage>(`${base(circleId)}/${chatWith}/messages`, { query: { before } });
}

/** POST .../chat/:with/messages: sending the same id again never saves it twice. */
export function sendMessage(circleId: string, chatWith: string, body: { id: string; text: string }) {
  return apiRequest<{ message: ChatMessage }>(`${base(circleId)}/${chatWith}/messages`, { method: 'POST', body });
}

/** POST .../chat/:with/read: I have seen everything up to this message. */
export function markChatRead(circleId: string, chatWith: string, lastId: string) {
  return apiRequest<{ read: boolean }>(`${base(circleId)}/${chatWith}/read`, { method: 'POST', body: { lastId } });
}
