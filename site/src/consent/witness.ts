import type { Message } from "../parse/types.ts";
import { fromBase64Url, toBase64Url } from "./hash.ts";
import { canonical } from "./minhash.ts";
import { sha256Head } from "./sha256.ts";

/**
 * Cross-examination. The uploader's browser reduces each member's messages to a small sketch. The member's browser makes
 * the same sketch from their own export and combines the two: everything both copies hold cancels out, and what is left
 * names the messages only one of them has. So a member can tell that words were put in their mouth.
 *
 * A sketch is an invertible Bloom lookup table without counters. Its cells look random to anyone without the room salt,
 * and don't show how much a member wrote.
 */
export const PARTS = 3;
export const CELLS = 96;
const PART = CELLS / PARTS;
const DAY = 86_400_000;
/** How far back each sketch reaches, in days. Members who joined late or have a shorter export use a later one. */
export const REACH = [Infinity, 365, 90] as const;
/** Sketches per room. In a larger group the members who wrote most get one. */
export const MAX_WITNESSED = 256;
const HEADER = 8;
export const WITNESS_BYTES = HEADER + REACH.length * CELLS * 8;

/** Finaliser of MurmurHash3: spreads a 32-bit number over all bits. */
function spread(x: number): number {
  let h = x;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
const checkOf = (key: number): number => spread(key ^ 0x5bd1e995);
const cellOf = (key: number, part: number): number =>
  part * PART + (spread(key ^ Math.imul(part + 1, 0x9e3779b1)) % PART);

/** Each cell is two numbers: the keys in it and their checksums, both combined with XOR. */
export type Table = Uint32Array;

/** Adds a key, or removes it when it is there already. */
export function toggle(table: Table, key: number): void {
  const check = checkOf(key);
  for (let part = 0; part < PARTS; part++) {
    const at = cellOf(key, part) * 2;
    table[at] = ((table[at] as number) ^ key) >>> 0;
    table[at + 1] = ((table[at + 1] as number) ^ check) >>> 0;
  }
}

/** Every key left in a table, or null when there are too many to tell apart. */
export function decode(table: Table): number[] | null {
  const rest = table.slice();
  const keys: number[] = [];
  for (let moved = true; moved; ) {
    moved = false;
    for (let cell = 0; cell < CELLS; cell++) {
      const key = rest[cell * 2] as number;
      const check = rest[cell * 2 + 1] as number;
      if ((key === 0 && check === 0) || checkOf(key) !== check) continue;
      if (![0, 1, 2].some((part) => cellOf(key, part) === cell)) continue;
      // A damaged table could go round in circles.
      if (keys.length >= CELLS) return null;
      toggle(rest, key);
      keys.push(key);
      moved = true;
    }
  }
  return rest.every((v) => v === 0) ? keys : null;
}

interface Said {
  t: number;
  key: number;
}

/** What a member wrote, as salted hashes. */
function said(messages: Message[], salt: string): Map<string, Said[]> {
  const by = new Map<string, Said[]>();
  for (const m of messages) {
    if (m.kind !== "text") continue;
    const text = canonical(m.text);
    if (!text) continue;
    let list = by.get(m.author);
    if (!list) {
      list = [];
      by.set(m.author, list);
    }
    list.push({ t: m.t, key: sha256Head(`${salt}said:${text}`) });
  }
  return by;
}

/**
 * One key per message. The second and later times a sentence was written get keys of their own, so a table shows how
 * often it was written, without depending on the order.
 */
function numbered(list: Said[]): Set<number> {
  const times = new Map<number, number>();
  const keys = new Set<number>();
  for (const { key } of list) {
    const n = times.get(key) ?? 0;
    times.set(key, n + 1);
    keys.add(n === 0 ? key : spread(key ^ Math.imul(n, 0x2c1b3c6d)));
  }
  return keys;
}

/** The sketch of one period. */
function sketch(list: Said[], from: number, to: number): Table {
  const table = new Uint32Array(CELLS * 2);
  for (const key of numbered(list.filter((s) => s.t >= from && s.t < to))) toggle(table, key);
  return table;
}

const span = (messages: Message[]): { from: number; to: number } => {
  let from = Infinity;
  let to = -Infinity;
  for (const { t } of messages) {
    if (t < from) from = t;
    if (t > to) to = t;
  }
  return { from: Math.floor(from / DAY), to: Math.floor(to / DAY) + 1 };
};
const starts = (from: number, to: number): number[] => REACH.map((days) => Math.max(from, to - days));

/** Dates are masked, so the server doesn't learn when the chat began or ended. */
const mask = (salt: string, name: string, i: number): number => sha256Head(`${salt}dates:${i}:${name}`);

/** One sketch per member, in the order of `names`. */
export function witness(messages: Message[], salt: string, names: string[]): string[] {
  const all = said(messages, salt);
  const { from, to } = span(messages);
  return names.map((name) => {
    const bytes = new Uint8Array(WITNESS_BYTES);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, from ^ mask(salt, name, 0));
    view.setUint32(4, to ^ mask(salt, name, 1));
    starts(from, to).forEach((start, i) => {
      sketch(all.get(name) ?? [], start * DAY, to * DAY).forEach((v, j) => {
        view.setUint32(HEADER + (i * CELLS * 2 + j) * 4, v);
      });
    });
    return toBase64Url(bytes);
  });
}

export interface Finding {
  /**
   * same: the copies agree. differs: the uploader's copy has messages under this name that this export lacks.
   * unclear: too many differences to tell them apart. short: this export starts too late to compare anything.
   * stranger: it has nothing by that name.
   */
  verdict: "same" | "differs" | "unclear" | "short" | "stranger";
  /** Messages under this name that only the uploader's copy has. */
  foreign: number;
  /** Messages only this export has, for example because the uploader deleted them. */
  missing: number;
  /** The start of the period that was compared, or null when nothing was. */
  since: number | null;
  /** True when an earlier period was tried too, and differed too much to compare. */
  earlierUnclear: boolean;
}

/** Compares a member's own export with the uploader's sketch of that member. Null when the sketch is unreadable. */
export function examine(messages: Message[], salt: string, name: string, sealed: string): Finding | null {
  let bytes: Uint8Array;
  try {
    bytes = fromBase64Url(sealed);
  } catch {
    return null;
  }
  if (bytes.length !== WITNESS_BYTES) return null;
  const view = new DataView(bytes.buffer);
  const from = view.getUint32(0) ^ mask(salt, name, 0);
  const to = view.getUint32(4) ^ mask(salt, name, 1);
  const own = said(messages, salt).get(name);
  const finding: Finding = {
    verdict: "stranger",
    foreign: 0,
    missing: 0,
    since: null,
    earlierUnclear: false,
  };
  if (!own) return finding;
  const mine = numbered(own);
  const begins = span(messages).from;
  const periods = starts(from, to);
  let tried = false;
  for (let i = 0; i < periods.length; i++) {
    const start = periods[i] as number;
    // When this export starts later than the period, what it lacks says nothing about the uploader. One day of slack
    // covers time zones.
    if (begins > start + 1) continue;
    const table = sketch(own, start * DAY, to * DAY);
    for (let j = 0; j < table.length; j++)
      table[j] = ((table[j] as number) ^ view.getUint32(HEADER + (i * CELLS * 2 + j) * 4)) >>> 0;
    const left = decode(table);
    if (!left) {
      tried = true;
      continue;
    }
    // Phones in different time zones put messages near the edge on different days: look them up in the whole export.
    const foreign = left.filter((key) => !mine.has(key)).length;
    return {
      verdict: foreign > 0 ? "differs" : "same",
      foreign,
      missing: left.length - foreign,
      since: start * DAY,
      earlierUnclear: tried,
    };
  }
  return { ...finding, verdict: tried ? "unclear" : "short" };
}
