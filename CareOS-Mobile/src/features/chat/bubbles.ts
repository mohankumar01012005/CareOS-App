import type { ChatFile, ChatMessage } from '@/api/chat.api';
import type { OutboxEntry } from '@/features/outbox/store';
import { localDateString } from '@/utils/time';

export type Bubble = {
  id: string;
  text: string;
  /** `localName`: still on this phone, not opened from the server. */
  file?: (ChatFile & { localName?: string; previewName?: string }) | null;
  at: string;
  mine: boolean;
  /** Only in the group, at the first message of a person in a row. */
  name: string | null;
  /** The first message of a day has the day above it. */
  firstOfDay: boolean;
  /** Set while it is only on this phone. */
  state?: 'sending' | 'waiting' | 'failed';
  /** Mine and on the server: one tick, two ticks, two coloured ticks. */
  status?: ChatMessage['status'];
};

/**
 * What the chat shows, newest first: messages still on this phone, then those from the server.
 * A message that was just sent is in both for a moment and shows once.
 */
export function toBubbles(saved: ChatMessage[], entries: OutboxEntry[], chatWith: string, myId?: string, group = false): Bubble[] {
  const known = new Set(saved.map((m) => m.id));
  const mine = entries.flatMap((e) =>
    e.kind === 'chat' && e.body.chatWith === chatWith && !known.has(e.id)
      ? [{ id: e.id, text: e.body.text, file: e.body.file && { ...e.body.file, localName: e.body.file.fileName }, at: e.at, sender: myId, name: null, state: e.state === 'sent' ? undefined : e.state, status: undefined }]
      : [],
  );
  const all = [
    ...mine.reverse(),
    ...saved.map((m) => ({ id: m.id, text: m.text, file: m.file, at: m.createdAt, sender: m.sender.id, name: m.sender.name, state: undefined, status: m.status })),
  ];
  const day = (iso: string) => localDateString(new Date(iso));
  return all.map(({ sender, name, ...m }, i) => {
    const older = all[i + 1];
    const firstOfDay = !older || day(older.at) !== day(m.at);
    const isMine = !!myId && sender === myId;
    return { ...m, mine: isMine, firstOfDay, name: group && !isMine && (firstOfDay || older.sender !== sender) ? name : null };
  });
}
