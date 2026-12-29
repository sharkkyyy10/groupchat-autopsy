import { blockedWord } from "./blocked.ts";
import { type Chat, type Entry, fold } from "./chat.ts";
import { compareNames } from "./order.ts";

export interface Joke {
  phrase: string;
  count: number;
  /** Different days on which it came up; at least 5. */
  days: number;
  /** How many members said it. */
  voices: number;
  /** Uses in its best 30 days, compared with an average 30 days of the chat. */
  burst: number;
}

export interface Stretch {
  /** The word without the stretch: "mdrrrr" counts as "mdr". */
  form: string;
  count: number;
  longest: string;
  /** Length of the longest one, which `longest` may shorten, and the first member to reach it. */
  letters: number;
  longestBy: number;
  /** Member who stretches it most. */
  by: number;
}

const MIN_DAYS = 5;
const DAY = 86_400_000;

const STOP = new Set(
  `a about after again all also an and any are as at be been but by did do does for from get got had has have he her him his i if in is it its just me more my
no not of off on or our out she so than that the their them then there they this to too up us was we were what when
where which who will with would you your i'm it's don't can't that's i'll we'll you're ok yes yeah
au aux avec ce ces cet cette dans de des du elle elles en est et eux il ils je la le les leur leurs lui ma mais me mes
moi mon ne nos notre nous on ou où par pas pour qu que qui sa se ses si son sur ta te tes toi ton tu un une vos votre
vous c'est d'un d'une j'ai qu'il n'est y a à été être ai as avait sont ont fait plus oui non`.split(/\s+/),
);

/** Words, plus every punctuation mark or emoji as a token of its own, which ends a phrase. */
const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’-]*|[^\s\p{L}\p{N}]/gu;
const STARTS_WORD = /^[\p{L}\p{N}]/u;
const NOISE = /https?:\S+|www\.\S+|\S+@\S+|@\u2068[^\u2069]*\u2069|@\S+/g;

export function words(text: string): string[] {
  const clean = /[@:]|www/.test(text) ? text.replace(NOISE, " | ") : text;
  return clean.toLowerCase().replaceAll("’", "'").match(WORD) ?? [];
}

const isContent = (w: string) => w.length > 1 && !STOP.has(w) && STARTS_WORD.test(w) && !/\d/.test(w);

function hash(word: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 0x01000193);
  return h;
}

/**
 * Calls `visit` for each phrase of 2 to 4 words that begins and ends with a content word. Stop-words are only allowed
 * inside, so "pineapple on pizza" stays readable and "on the" never counts.
 */
function phrases(tokens: string[], visit: (start: number, end: number) => void): void {
  for (let i = 0; i < tokens.length - 1; i++) {
    if (!isContent(tokens[i] as string)) continue;
    for (let j = i + 1; j < Math.min(i + 4, tokens.length); j++) {
      const word = tokens[j] as string;
      if (/\d/.test(word) || !STARTS_WORD.test(word)) break;
      if (isContent(word)) visit(i, j + 1);
    }
  }
}

/**
 * Counts, per hash bucket, on how many days any phrase in the bucket was used. A bucket never undercounts, so a phrase
 * below the limit in either of two tables can be skipped for certain. This keeps memory flat on very large chats.
 */
class DayFilter {
  private readonly mask: number;
  private readonly tables: { days: Uint8Array; last: Uint16Array }[];
  constructor(messages: number) {
    const bits = Math.min(24, Math.max(16, Math.ceil(Math.log2(messages * 4 + 1))));
    this.mask = 2 ** bits - 1;
    this.tables = [0, 1].map(() => ({ days: new Uint8Array(2 ** bits), last: new Uint16Array(2 ** bits) }));
  }
  private slot(h: number, table: number): number {
    const mixed = Math.imul(h ^ (h >>> 15), table ? 0x9e3779b1 : 0x85ebca6b);
    return (mixed ^ (mixed >>> 13)) & this.mask;
  }
  /** `day` must be 1 or more, because 0 marks an unused bucket. */
  add(h: number, day: number): void {
    this.tables.forEach(({ days, last }, i) => {
      const s = this.slot(h, i);
      if (last[s] === day || (days[s] as number) >= MIN_DAYS) return;
      last[s] = day;
      days[s] = (days[s] as number) + 1;
    });
  }
  may(h: number): boolean {
    return this.tables.every(({ days }, i) => (days[this.slot(h, i)] as number) >= MIN_DAYS);
  }
}

const phraseHash = (hashes: number[], start: number, end: number): number => {
  let h = end - start;
  for (let i = start; i < end; i++) h = Math.imul(h ^ (hashes[i] as number), 0x5bd1e995) + (h >>> 13);
  return h;
};

export function runningJokes(chat: Chat, limit = 8): Joke[] {
  const { entries, secrets } = chat;
  if (entries.length === 0) return [];
  const first = Math.floor((entries[0] as Entry).t / DAY);
  const last = Math.floor((entries[entries.length - 1] as Entry).t / DAY);
  const filter = new DayFilter(entries.length);
  const dayOf = (e: Entry) => Math.floor(e.t / DAY) - first + 1;
  for (const e of entries) {
    if (e.media) continue;
    const tokens = words(e.text);
    if (tokens.length < 2) continue;
    const hashes = tokens.map(hash);
    phrases(tokens, (i, j) => filter.add(phraseHash(hashes, i, j), dayOf(e)));
  }

  const found = new Map<string, { days: number[]; who: Set<number>; size: number }>();
  for (const e of entries) {
    if (e.media) continue;
    const tokens = words(e.text);
    if (tokens.length < 2) continue;
    const hashes = tokens.map(hash);
    phrases(tokens, (i, j) => {
      if (!filter.may(phraseHash(hashes, i, j))) return;
      const phrase = tokens.slice(i, j).join(" ");
      let row = found.get(phrase);
      if (!row) {
        row = { days: [], who: new Set(), size: j - i };
        found.set(phrase, row);
      }
      row.days.push(dayOf(e));
      row.who.add(e.who);
    });
  }

  for (const [phrase, row] of found)
    if (new Set(row.days).size < MIN_DAYS || exposes(phrase, secrets) || blockedWord(phrase))
      found.delete(phrase);

  // "blue kayak" inside "captain blue kayak": keep the longer phrase if it is most of the uses, else the shorter.
  for (const size of [4, 3])
    for (const [phrase, row] of [...found].filter(([, r]) => r.size === size)) {
      const parts = phrase.split(" ");
      for (const sub of subPhrases(parts)) {
        const inner = found.get(sub);
        if (!inner) continue;
        if (row.days.length >= 0.6 * inner.days.length) found.delete(sub);
        else {
          found.delete(phrase);
          break;
        }
      }
    }

  const span = Math.max(30, last - first + 1);
  return [...found]
    .map(([phrase, { days, who }]) => {
      let peak = 0;
      for (let i = 0, j = 0; i < days.length; i++) {
        while ((days[i] as number) - (days[j] as number) >= 30) j++;
        peak = Math.max(peak, i - j + 1);
      }
      const usual = (days.length * 30) / span;
      return {
        phrase,
        count: days.length,
        days: new Set(days).size,
        voices: who.size,
        burst: peak / usual,
        surprise: peak * Math.log(peak / usual) - (peak - usual),
      };
    })
    .sort((a, b) => score(b) - score(a) || compareNames(a.phrase, b.phrase))
    .filter(freshWords())
    .slice(0, limit)
    .map(({ surprise: _, ...joke }) => joke);
}

/**
 * Bursty and frequent first. The plain burst ratio favours rare phrases, whose uses cluster by chance, so ranking uses
 * the Poisson log-likelihood ratio of the best 30 days. A phrase only one person uses is a habit more than a joke, so
 * it counts half.
 */
const score = (j: Joke & { surprise: number }) =>
  j.surprise * Math.log2(1 + j.count) * (j.voices > 1 ? 1 : 0.5);

/** Keeps a phrase only if no better one shares a word with it, so one joke does not fill the card with its fragments. */
function freshWords(): (joke: Joke) => boolean {
  const taken = new Set<string>();
  return ({ phrase }) => {
    const mine = phrase.split(" ").filter(isContent);
    if (mine.some((w) => taken.has(w))) return false;
    for (const w of mine) taken.add(w);
    return true;
  };
}

function subPhrases(parts: string[]): string[] {
  const out: string[] = [];
  for (let size = parts.length - 1; size >= 2; size--)
    for (let i = 0; i + size <= parts.length; i++) out.push(parts.slice(i, i + size).join(" "));
  return out;
}

/** True when a phrase contains part of the name of someone who opted out or is hidden. */
export const exposes = (phrase: string, secrets: Set<string>): boolean =>
  secrets.size > 0 &&
  fold(phrase)
    .split(/[^\p{L}\p{N}]+/u)
    .some((part) => secrets.has(part));

const LAUGH =
  /^(?:(?:ha|ah){2,}h?a?|(?:he|eh){2,}h?e?|(?:hi|ih){2,}h?i?|(?:ja|aj){2,}j?a?|(?:je){2,}|(?:ke){2,}|(?:xa){2,}|(?:lo){2,}l?)$/;

/** "mdrrrr" → "mdr", "hahahaha" → "haha", "lololol" → "lol". Null for a word that is not stretched. */
export function unstretch(word: string): string | null {
  const flat = word.replace(/(\p{L})\1{2,}/gu, "$1");
  if (LAUGH.test(flat)) {
    if (flat.startsWith("lo")) return "lol";
    const vowel = /[aeio]/.exec(flat)?.[0] ?? "a";
    const consonant = /[^aeio]/.exec(flat)?.[0] ?? "h";
    return (consonant + vowel).repeat(2);
  }
  return flat === word ? null : flat;
}

export function stretches(chat: Chat, limit = 5): Stretch[] {
  const found = new Map<string, { count: number; longest: string; longestBy: number; by: number[] }>();
  for (const e of chat.entries) {
    if (e.media) continue;
    for (const word of words(e.text)) {
      if (word.length < 4 || /[\d'-]/.test(word)) continue;
      const form = unstretch(word);
      if (form === null || form.length < 2 || exposes(form, chat.secrets) || exposes(word, chat.secrets))
        continue;
      let row = found.get(form);
      if (!row) {
        row = { count: 0, longest: "", longestBy: 0, by: chat.members.map(() => 0) };
        found.set(form, row);
      }
      row.count++;
      if (word.length > row.longest.length) {
        row.longest = word;
        row.longestBy = e.who;
      }
      row.by[e.who] = (row.by[e.who] as number) + 1;
    }
  }
  return [...found]
    .filter(([form, { count }]) => count >= 3 && !blockedWord(form))
    .map(([form, { count, longest, longestBy, by }]) => ({
      form,
      count,
      longest: longest.length > 24 ? `${longest.slice(0, 23)}…` : longest,
      letters: longest.length,
      longestBy,
      by: by.indexOf(Math.max(...by)),
    }))
    .sort((a, b) => b.count - a.count || compareNames(a.form, b.form))
    .slice(0, limit);
}
