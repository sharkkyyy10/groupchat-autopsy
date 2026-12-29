import type { Chat } from "./chat.ts";

export interface Volume {
  messages: number;
  /** Share of all counted messages, 0 to 1. */
  share: number;
  words: number;
  /** Average over text messages only. */
  wordsPerMessage: number;
  mediaShare: number;
}

export function countWords(text: string): number {
  let words = 0;
  let inside = false;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const space = code === 32 || (code >= 9 && code <= 13) || code === 160 || code === 0x202f;
    if (!space && !inside) words++;
    inside = !space;
  }
  return words;
}

export function volume(chat: Chat): Volume[] {
  const rows = chat.members.map(() => ({ messages: 0, media: 0, words: 0 }));
  for (const e of chat.entries) {
    const row = rows[e.who] as (typeof rows)[number];
    row.messages++;
    if (e.media) row.media++;
    row.words += countWords(e.text);
  }
  return rows.map(({ messages, media, words }) => ({
    messages,
    share: messages / Math.max(1, chat.entries.length),
    words,
    wordsPerMessage: words / Math.max(1, messages - media),
    mediaShare: media / Math.max(1, messages),
  }));
}

/**
 * A quiet presence: posts on at least one of the group's busy days (the top quarter by number of messages), yet
 * writes less than 2% of the messages. Exports hold no read receipts, so this says nothing about who reads.
 */
export function quietMembers(chat: Chat): boolean[] {
  const perDay = new Map<number, number>();
  for (const e of chat.entries) {
    const day = Math.floor(e.t / 86_400_000);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  const counts = [...perDay.values()].sort((a, b) => a - b);
  const busy = counts[Math.floor(counts.length * 0.75)] ?? 0;
  const seen = new Set<number>();
  const messages = chat.members.map(() => 0);
  for (const e of chat.entries) {
    messages[e.who] = (messages[e.who] as number) + 1;
    if ((perDay.get(Math.floor(e.t / 86_400_000)) as number) >= busy) seen.add(e.who);
  }
  return messages.map((n, who) => seen.has(who) && n < 0.02 * chat.entries.length);
}
