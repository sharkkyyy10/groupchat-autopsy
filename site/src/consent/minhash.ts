import type { Message } from "../parse/types.ts";
import { mulberry32 } from "../stats/random.ts";
import { sha256Head } from "./sha256.ts";

/**
 * Proof of shared history. Every member of a group holds nearly the same export, so each browser reduces its own to a
 * signature of 128 numbers. The share of equal numbers estimates how much of the two histories is the same. The room
 * salt goes into every hash, so without the invite link a signature can't be tied to any text.
 */
export const HASHES = 128;
const PRIME = 2 ** 31 - 1;
const SEED = 0x6a7;
const SHORTEST = 8;
/** With fewer different messages than this, a signature says too little. */
export const FEWEST = 8;

const functions = (() => {
  const next = mulberry32(SEED);
  return Array.from({ length: HASHES }, () => {
    const a = (next() % PRIME) | 1;
    // An odd a can still equal the prime, which would send every value to the same hash.
    return { a: a === PRIME ? 1 : a, b: next() % PRIME };
  });
})();

/** Text as it is in every member's export: no case, spacing, width or mention differences. */
export const canonical = (text: string): string =>
  text
    .replace(/@\u2068[^\u2069]*\u2069|@\d{5,}/g, " ")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** (a·x + b) mod 2^31 − 1. The product exceeds 2^53, so x is split into two halves. */
export function mix(a: number, b: number, x: number): number {
  const high = (a * (x >>> 16)) % PRIME;
  return (high * 65536 + a * (x & 0xffff) + b) % PRIME;
}

/** The set of hashed messages behind a signature. */
export function elements(messages: Message[], salt: string): Set<number> {
  const set = new Set<number>();
  for (const m of messages) {
    if (m.kind !== "text") continue;
    const text = canonical(m.text);
    if (text.length >= SHORTEST) set.add(sha256Head(salt + text));
  }
  return set;
}

export function signSet(set: Set<number>): number[] {
  const xs = Uint32Array.from(set);
  return functions.map(({ a, b }) => {
    let least = PRIME;
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i] as number;
      // Same as mix(), written out with a multiplication by 1/p, because "%" on doubles is slow in a hot loop.
      let high = a * (x >>> 16);
      high -= Math.floor(high * INVERSE) * PRIME;
      let value = high * 65536 + a * (x & 0xffff) + b;
      value -= Math.floor(value * INVERSE) * PRIME;
      if (value >= PRIME) value -= PRIME;
      else if (value < 0) value += PRIME;
      if (value < least) least = value;
    }
    return least;
  });
}
const INVERSE = 1 / PRIME;

/** The signature of a chat, or null when it is too short to prove anything. */
export function minhash(messages: Message[], salt: string): number[] | null {
  const set = elements(messages, salt);
  return set.size < FEWEST ? null : signSet(set);
}

export const overlap = (a: number[], b: number[]): number =>
  a.reduce((same, v, i) => (v === b[i] ? same + 1 : same), 0) / HASHES;
