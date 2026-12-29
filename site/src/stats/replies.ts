import type { Chat, Entry } from "./chat.ts";

export const REPLY_WINDOW = 10 * 60_000;

export interface Pair {
  /** `from` answers `to`. */
  from: number;
  to: number;
  count: number;
  /** Median time to answer in minutes, over answers within the reply window. Null when there are none. */
  medianMinutes: number | null;
}

/**
 * The member an entry answers, if any: the target of an explicit reply, or else the author of the message right
 * before it when that is someone else and at most 10 minutes old.
 */
export function answered(
  entry: Entry,
  previous: Entry | undefined,
): { to: number; delay: number | null } | null {
  const near =
    previous && previous.who !== entry.who && entry.t - previous.t <= REPLY_WINDOW
      ? entry.t - previous.t
      : null;
  if (entry.answers !== undefined)
    return { to: entry.answers, delay: previous?.who === entry.answers ? near : null };
  return near === null ? null : { to: (previous as Entry).who, delay: near };
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = Float64Array.from(values).sort();
  const mid = sorted.length >> 1;
  return sorted.length % 2
    ? (sorted[mid] as number)
    : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

export function replies(chat: Chat): Pair[] {
  const n = chat.members.length;
  const found = new Map<number, { count: number; delays: number[] }>();
  chat.entries.forEach((entry, i) => {
    const answer = answered(entry, chat.entries[i - 1]);
    if (!answer) return;
    const key = entry.who * n + answer.to;
    let pair = found.get(key);
    if (!pair) {
      pair = { count: 0, delays: [] };
      found.set(key, pair);
    }
    pair.count++;
    if (answer.delay !== null) pair.delays.push(answer.delay / 60_000);
  });
  return [...found]
    .sort(([a], [b]) => a - b)
    .map(([key, { count, delays }]) => ({
      from: Math.floor(key / n),
      to: key % n,
      count,
      medianMinutes: median(delays),
    }));
}
