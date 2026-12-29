import type { Chat, Entry } from "./chat.ts";
import { byQuarter, quarterLabel } from "./graph.ts";
import { answered, median } from "./replies.ts";

/** One of the uploader's own bonds that is fading. Bonds between two other people are never computed. */
export interface FadingBond {
  /** Index of the other person in the report's members. */
  who: number;
  name: string;
  quarters: { label: string; strength: number; answers: number }[];
  /** One-sided p-value of the Mann–Kendall test for a decline. */
  p: number;
  /** Median minutes to answer each other in the earlier half, when there was anything to measure. */
  usedToTake: number | null;
  /** Whole months from their last answer to the end of the chat. */
  monthsSince: number;
}

export const ALPHA = 0.05;
export const MIN_QUARTERS = 4;

/** How many orderings of n values have exactly k descending pairs, as a share of all n! orderings. */
function descents(n: number): number[] {
  let row = [1];
  for (let size = 2; size <= n; size++) {
    const next = new Array<number>(row.length + size - 1).fill(0);
    row.forEach((share, k) => {
      for (let extra = 0; extra < size; extra++) next[k + extra] = (next[k + extra] as number) + share / size;
    });
    row = next;
  }
  return row;
}

/** Upper tail of the standard normal distribution (Abramowitz and Stegun 26.2.17, error below 7.5e-8). */
function normalTail(z: number): number {
  if (z < 0) return 1 - normalTail(-z);
  const t = 1 / (1 + 0.2316419 * z);
  const poly =
    t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * poly;
}

/**
 * Mann–Kendall test for a downward trend. S counts rising pairs minus falling pairs. The p-value is one-sided, because
 * only a decline matters here: exact for up to 30 values without ties, else the normal approximation with the usual
 * tie and continuity corrections.
 */
export function mannKendall(values: number[]): { s: number; p: number } {
  const n = values.length;
  let up = 0;
  let down = 0;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      if ((values[j] as number) > (values[i] as number)) up++;
      else if ((values[j] as number) < (values[i] as number)) down++;
    }
  const s = up - down;
  const ties = new Map<number, number>();
  for (const v of values) ties.set(v, (ties.get(v) ?? 0) + 1);
  if (ties.size === n && n <= 30)
    return {
      s,
      p: descents(n)
        .slice(down)
        .reduce((a, b) => a + b, 0),
    };
  let variance = n * (n - 1) * (2 * n + 5);
  for (const t of ties.values()) variance -= t * (t - 1) * (2 * t + 5);
  variance /= 18;
  if (variance <= 0) return { s, p: 1 };
  return { s, p: normalTail((-s - Math.sign(-s)) / Math.sqrt(variance)) };
}

/**
 * Finds the uploader's fading bonds. The strength of a bond in a quarter is the number of answers in both directions,
 * divided by the geometric mean of both members' messages, so a quiet quarter alone is not a decline. It is followed
 * from the first quarter they answered each other in, until the end. Hidden members are skipped altogether: a card
 * about "you and Member A" would tell the uploader who that is.
 */
export function fadingBonds(chat: Chat, uploader: string | null): FadingBond[] {
  const me = chat.members.findIndex((m) => !m.hidden && m.name === uploader);
  const last = chat.entries[chat.entries.length - 1];
  if (me < 0 || !last) return [];
  const n = chat.members.length;
  const rows = byQuarter(chat).map(({ q, entries }) => {
    const messages = new Array<number>(n).fill(0);
    const answers = new Array<number>(n).fill(0);
    const delays: number[][] = Array.from({ length: n }, () => []);
    const latest = new Array<number>(n).fill(-Infinity);
    entries.forEach((entry: Entry, i) => {
      messages[entry.who] = (messages[entry.who] as number) + 1;
      const answer = answered(entry, entries[i - 1]);
      if (!answer || (entry.who !== me && answer.to !== me)) return;
      const other = entry.who === me ? answer.to : entry.who;
      answers[other] = (answers[other] as number) + 1;
      latest[other] = entry.t;
      if (answer.delay !== null) (delays[other] as number[]).push(answer.delay / 60_000);
    });
    return { label: quarterLabel(q), messages, answers, delays, latest };
  });

  return chat.members.flatMap((member, who): FadingBond[] => {
    if (who === me || member.hidden) return [];
    const begin = rows.findIndex((r) => (r.answers[who] as number) > 0);
    const mine = begin < 0 ? [] : rows.slice(begin);
    if (mine.length < MIN_QUARTERS) return [];
    const quarters = mine.map((r) => {
      const activity = Math.sqrt((r.messages[me] as number) * (r.messages[who] as number));
      const answers = r.answers[who] as number;
      return { label: r.label, answers, strength: activity > 0 ? answers / activity : 0 };
    });
    const { s, p } = mannKendall(quarters.map((q) => q.strength));
    if (s >= 0 || p >= ALPHA) return [];
    const early = mine.slice(0, Math.ceil(mine.length / 2)).flatMap((r) => r.delays[who] as number[]);
    const lastAnswer = Math.max(...mine.map((r) => r.latest[who] as number));
    return [
      {
        who,
        name: member.name,
        quarters,
        p,
        usedToTake: median(early),
        monthsSince: Math.floor((last.t - lastAnswer) / (30.44 * 86_400_000)),
      },
    ];
  });
}
