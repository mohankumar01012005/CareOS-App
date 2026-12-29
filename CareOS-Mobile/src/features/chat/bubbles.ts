import type { ChatFile, ChatMessage, ChatQuote, Reaction, SharedItem } from '@/api/chat.api';
import type { OutboxEntry } from '@/features/outbox/store';
import { localDateString } from '@/utils/time';

export type Bubble = {
  id: string;
  text: string;
  /** `localName`: still on this phone, not opened from the server. */
  file?: (ChatFile & { localName?: string; previewName?: string }) | null;
  shared?: SharedItem | null;
  /** A forwarded file that is still waiting here is opened from the message it comes from. */
  fileFrom?: { chatWith: string; id: string };
  sender: ChatMessage['sender'];
  replyTo?: ChatQuote | null;
  forwarded?: boolean;
  reactions?: Reaction[];
  pinned?: boolean;
  starred?: boolean;
  deleted?: boolean;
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

/** Each emoji once, the most used first. */
export function countReactions(reactions: Reaction[]) {
  const counts = new Map<string, number>();
  for (const { emoji } of reactions) counts.set(emoji, (counts.get(emoji) ?? 0) + 1);
  return [...counts].map(([emoji, n]) => ({ emoji, n })).sort((a, b) => b.n - a.n);
}

/** This message as an answer shows it. */
export const toQuote = ({ id, text, file, shared, sender, at, deleted }: Bubble): ChatQuote => ({
  id,
  text,
  file: file && { kind: file.kind, name: file.name, size: file.size },
  shared,
  sender,
  createdAt: at,
  deleted,
});

/**
 * What the chat shows, newest first: messages still on this phone, then those from the server.
 * A message that was just sent is in both for a moment and shows once.
 */
export function toBubbles(saved: ChatMessage[], entries: OutboxEntry[], chatWith: string, myId?: string, group = false): Bubble[] {
  const known = new Set(saved.map((m) => m.id));
  const mine = entries.flatMap((e): Omit<Bubble, 'mine' | 'name' | 'firstOfDay'>[] => {
    if (e.kind !== 'chat' || e.body.chatWith !== chatWith || known.has(e.id)) return [];
    const { text, file, share, forward, replyTo } = e.body;
    return [
      {
        id: e.id,
        text,
        file: file ? { ...file, localName: file.fileName } : forward?.file,
        shared: share ?? forward?.shared,
        fileFrom: forward && { chatWith: forward.from, id: forward.messageId },
        forwarded: !!forward,
        replyTo,
        at: e.at,
        sender: { id: myId ?? null, name: null },
        state: e.state === 'sent' ? undefined : e.state,
      },
    ];
  });
  const all: typeof mine = [...mine.reverse(), ...saved.map(({ createdAt, ...m }) => ({ ...m, at: createdAt }))];
  const day = (iso: string) => localDateString(new Date(iso));
  return all.map((m, i) => {
    const { sender } = m;
    const older = all[i + 1];
    const firstOfDay = !older || day(older.at) !== day(m.at);
    const isMine = !!myId && sender.id === myId;
    return { ...m, mine: isMine, firstOfDay, name: group && !isMine && (firstOfDay || older.sender.id !== sender.id) ? sender.name : null };
  });
}
