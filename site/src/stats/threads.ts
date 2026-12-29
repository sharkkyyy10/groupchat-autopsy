import type { Chat, Entry } from "./chat.ts";

/** A thread ends after three hours of silence. */
export const SILENCE = 3 * 3_600_000;

export interface Threads {
  starts: number;
  /** Messages by others in the threads this member started. */
  attracted: number;
  /** Threads this member had the last word in. */
  closes: number;
}

export function threads(chat: Chat): Threads[] {
  const rows = chat.members.map(() => ({ starts: 0, attracted: 0, closes: 0 }));
  let starter = -1;
  chat.entries.forEach((entry, i) => {
    const previous = chat.entries[i - 1];
    if (!previous || entry.t - previous.t >= SILENCE) {
      if (previous) (rows[previous.who] as Threads).closes++;
      (rows[entry.who] as Threads).starts++;
      starter = entry.who;
    } else if (entry.who !== starter) (rows[starter] as Threads).attracted++;
  });
  const last: Entry | undefined = chat.entries[chat.entries.length - 1];
  if (last) (rows[last.who] as Threads).closes++;
  return rows;
}
