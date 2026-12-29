import type { TFunction } from 'i18next';

import type { ChatFile, ChatQuote } from '@/api/chat.api';

import { sharedLabel } from './shared';

/** "Photo", "Video", "Voice message", or the name of a document; null for a text message. */
export function fileLabel(t: TFunction, file?: Pick<ChatFile, 'kind' | 'name'> | null) {
  if (!file) return null;
  if (file.kind === 'DOCUMENT') return file.name;
  return t(file.kind === 'PHOTO' ? 'notes.files.photo' : file.kind === 'VIDEO' ? 'chat.files.video' : 'notes.files.voice');
}

/** One line that says what a message is. */
export function messageLabel(t: TFunction, message: Pick<ChatQuote, 'text' | 'file' | 'shared' | 'deleted'>) {
  if (message.deleted) return t('chat.deleted');
  return fileLabel(t, message.file) ?? (message.shared ? sharedLabel(t, message.shared) : message.text);
}
