import type { Role } from '@/constants/roles';

import { apiRequest } from './client';
import type { CareDocument } from './documents.api';
import type { VitalReading } from './health.api';
import type { Note } from './notes.api';
import type { CareTask, Medication } from './today.api';
import type { DoctorVisit } from './visits.api';

/** The chat with the whole care group. Other chats are named by the user id of the other person. */
export const EVERYONE = 'all';

/** The server takes only these. */
export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
/** `id` and `name`: who reacted. One per person. */
export type Reaction = { emoji: string; id: string; name: string };

export type ChatFileKind = 'PHOTO' | 'VIDEO' | 'DOCUMENT' | 'VOICE';
export type ChatFile = { kind: ChatFileKind; name: string; size: number; durationSeconds?: number | null; hasPreview?: boolean };

/** A medicine, task, note, visit, document or reading in a message, as it is now. `id` and `item` are null when it was deleted. */
export type SharedItem = { id: string | null } & (
  | { kind: 'MEDICINE'; item: Pick<Medication, 'name' | 'dosage' | 'form' | 'foodTiming' | 'schedule' | 'status'> | null }
  | { kind: 'TASK'; item: Pick<CareTask, 'title' | 'category' | 'status' | 'dueDate' | 'timeSlot' | 'exactTime'> | null }
  | { kind: 'NOTE'; item: Pick<Note, 'content' | 'category' | 'urgency' | 'vitalsSnapshot' | 'createdAt'> | null }
  | { kind: 'VISIT'; item: Pick<DoctorVisit, 'doctorName' | 'date' | 'time' | 'place' | 'status'> | null }
  | { kind: 'DOCUMENT'; item: Pick<CareDocument, 'title' | 'category' | 'privacyLevel'> | null }
  | { kind: 'READING'; item: Pick<VitalReading, 'vitalType' | 'measurements' | 'recordedAt' | 'alertSeverity' | 'abnormalReasons'> | null }
);
export type SharedKind = SharedItem['kind'];

/** What an answer shows of the message it answers. */
export type ChatQuote = {
  id: string;
  /** Empty when the message is a file, or deleted. */
  text: string;
  file?: ChatFile | null;
  /** With this, `text` only says the same in words. */
  shared?: SharedItem | null;
  sender: { id: string | null; name: string | null };
  createdAt: string;
  /** Deleted for everyone: only this is left. */
  deleted?: boolean;
};

export type ChatMessage = ChatQuote & {
  replyTo?: ChatQuote | null;
  forwarded?: boolean;
  reactions?: Reaction[];
  /** For everybody in this chat. */
  pinned?: boolean;
  /** Only for me. */
  starred?: boolean;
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
/** `pinned`: only on the first page, newest first. */
export type MessagePage = { messages: ChatMessage[]; hasMore: boolean; pinned?: ChatMessage[] };

/** Times are null when it happened before the server kept them. */
export type MessageReader = {
  id: string;
  name: string;
  profilePhoto: string | null;
  status: 'SENT' | 'DELIVERED' | 'SEEN';
  deliveredAt: string | null;
  seenAt: string | null;
};
export type ForwardFrom = { from: string; messageId: string };

const base = (circleId: string) => `/api/care-circles/${circleId}/chat`;

/** GET .../chat: everyone first, then each person. */
export function listChats(circleId: string) {
  return apiRequest<ChatList>(base(circleId));
}

/** GET .../chat/:with/messages: newest first, 30 at a time; `before` is the oldest message already here. */
export function listMessages(circleId: string, chatWith: string, before?: string) {
  return apiRequest<MessagePage>(`${base(circleId)}/${chatWith}/messages`, { query: { before } });
}

/** The photos, videos and documents of a chat, newest first, 30 at a time. */
export function listChatFiles(circleId: string, chatWith: string, before?: string) {
  return apiRequest<MessagePage>(`${base(circleId)}/${chatWith}/messages`, { query: { files: 1, before } });
}

/** POST .../chat/:with/messages: sending the same id again never saves it twice. */
export function sendMessage(circleId: string, chatWith: string, body: { id: string; replyTo?: string } & ({ text: string; share?: { kind: SharedKind; id: string } } | { file: true } | { forward: ForwardFrom })) {
  return apiRequest<{ message: ChatMessage }>(`${base(circleId)}/${chatWith}/messages`, { method: 'POST', body });
}

/** POST .../chat/:with/files: where to send a file; null when the server already has it. */
export function startUpload(circleId: string, chatWith: string, body: { id: string; preview?: string } & Omit<ChatFile, 'hasPreview'>) {
  return apiRequest<{ uploadUrl: string | null; headers: Record<string, string> }>(`${base(circleId)}/${chatWith}/files`, { method: 'POST', body });
}

/** GET .../chat/:with/files/:messageId: a link that works for 15 minutes, to the file or to the small picture of a video. */
export function getChatFileLink(circleId: string, chatWith: string, messageId: string, preview = false) {
  return apiRequest<{ url: string; expiresAt: string }>(`${base(circleId)}/${chatWith}/files/${messageId}${preview ? '?preview=1' : ''}`);
}

/** POST .../chat/:with/read: I have seen everything up to this message. */
export function markChatRead(circleId: string, chatWith: string, lastId: string) {
  return apiRequest<{ read: boolean }>(`${base(circleId)}/${chatWith}/read`, { method: 'POST', body: { lastId } });
}

/** PATCH .../messages/:id: my star, the pin on top of the chat for everybody, or my reaction (null takes it away). */
export function changeMessage(circleId: string, chatWith: string, messageId: string, body: { starred: boolean } | { pinned: boolean } | { reaction: string | null }) {
  return apiRequest<void>(`${base(circleId)}/${chatWith}/messages/${messageId}`, { method: 'PATCH', body });
}

/** DELETE .../messages/:id: for everyone only what I wrote myself. */
export function deleteMessage(circleId: string, chatWith: string, messageId: string, who: 'me' | 'everyone') {
  return apiRequest<void>(`${base(circleId)}/${chatWith}/messages/${messageId}`, { method: 'DELETE', query: { for: who } });
}

/** GET .../messages/:id/info: when it was sent, reached and seen. For a message from somebody else only my own times. */
export function getMessageInfo(circleId: string, chatWith: string, messageId: string) {
  return apiRequest<{ sentAt: string; people: MessageReader[] }>(`${base(circleId)}/${chatWith}/messages/${messageId}/info`);
}

/** GET .../chat/starred: my starred messages of all chats, newest first. */
export function listStarred(circleId: string) {
  return apiRequest<{ messages: (ChatMessage & { with: string })[] }>(`${base(circleId)}/starred`);
}
