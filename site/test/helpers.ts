import type { Message } from "../src/parse/types.ts";
import { applyChoices, type Chat } from "../src/stats/chat.ts";
import { mulberry32 } from "../src/stats/random.ts";

/** Builds messages from "2025-01-06 10:00 Ann: hello" lines. "Ann: [media]" is a media message. */
export function script(text: string): Message[] {
  return text
    .trim()
    .split("\n")
    .map((line) => {
      const m = /^\s*(\S+) (\S+) ([^:]+): (.*)$/.exec(line);
      if (!m) throw new Error(`bad line: ${line}`);
      const media = m[4] === "[media]";
      return {
        t: Date.parse(`${m[1]}T${m[2]}${(m[2] as string).length === 5 ? ":00" : ""}Z`),
        author: m[3] as string,
        text: media ? "" : (m[4] as string),
        kind: media ? "media" : "text",
      };
    });
}

export const chatOf = (text: string): Chat => applyChoices(script(text), { out: [], hidden: {} });

const SYLLABLES =
  "ba co di fu ga hi jo ka lu mi no pe qua ro su ta vi wo xe zu bra cle dro fli gre plo sta tri".split(" ");
const EMOJI = ["😂", "🔥", "🎉", "🌙", "👍🏽", "❤️"];
export const NAMES = [
  "Ada",
  "Bo Li",
  "Chloé",
  "Dmitri",
  "Eve",
  "Farid",
  "Gus",
  "Hana",
  "Ivo",
  "Jun",
  "Kai",
  "Léa",
];

/** A random synthetic group: different sizes, habits and hours for every seed. */
export function randomChat(seed: number, size?: number): Message[] {
  const next = mulberry32(seed * 7919 + 13);
  const rnd = () => next() / 2 ** 32;
  const int = (n: number) => next() % n;
  const n = 2 + int(NAMES.length - 1);
  const names = NAMES.slice(0, n);
  const vocabulary = Array.from({ length: 160 }, () =>
    Array.from({ length: 1 + int(3) }, () => SYLLABLES[int(SYLLABLES.length)]).join(""),
  );
  const people = names.map((name) => ({
    name,
    weight: rnd() ** 3 + 0.01,
    words: 1 + int(24),
    media: rnd() * 0.3,
    emoji: rnd() * 0.5,
    loud: rnd() * 0.5,
  }));
  const total = people.reduce((s, p) => s + p.weight, 0);
  const count = size ?? 5 + int(400);
  let t = Date.UTC(2023, int(12), 1 + int(28), int(24));
  const gapDays = rnd() * 3;
  const out: Message[] = [];
  for (let i = 0; i < count; i++) {
    t += rnd() < 0.85 ? int(9 * 60_000) : Math.floor(rnd() * gapDays * 86_400_000);
    let x = rnd() * total;
    const person =
      people.find((p) => {
        x -= p.weight;
        return x < 0;
      }) ?? (people[0] as (typeof people)[number]);
    const media = rnd() < person.media;
    let text = Array.from({ length: 1 + int(person.words) }, () => vocabulary[int(vocabulary.length)]).join(
      " ",
    );
    if (rnd() < person.emoji) text += ` ${EMOJI[int(EMOJI.length)]}`;
    if (rnd() < person.loud) text += "!!";
    if (rnd() < 0.05) text = "hahahaha";
    out.push({ t, author: person.name, text: media ? "" : text, kind: media ? "media" : "text" });
  }
  return out;
}

const two = (n: number) => String(n).padStart(2, "0");

/** Writes messages the way each phone exports them, with that phone's date style, marks and media placeholder. */
export function exportAs(style: "ios" | "android" | "us", messages: Message[]): string {
  return messages
    .map(({ t, author, text, kind }) => {
      const d = new Date(t);
      const [y, mo, da, h, mi] = [
        d.getUTCFullYear(),
        d.getUTCMonth() + 1,
        d.getUTCDate(),
        d.getUTCHours(),
        two(d.getUTCMinutes()),
      ];
      const half = `${h % 12 || 12}:${mi} ${h < 12 ? "AM" : "PM"}`;
      if (style === "ios")
        return `[${two(da)}/${two(mo)}/${y}, ${two(h)}:${mi}:${two(d.getUTCSeconds())}] ${author}: ${kind === "media" ? "\u200eimage omitted" : text}`;
      const body = `${author}: ${kind === "media" ? "<Media omitted>" : text}`;
      return style === "android"
        ? `${two(da)}/${two(mo)}/${y}, ${two(h)}:${mi} - ${body}`
        : `${mo}/${da}/${y % 100}, ${half} - ${body}`;
    })
    .join("\n");
}

/** Drops each message with the given probability, as deleted messages do. */
export function lose(messages: Message[], share: number, seed: number): Message[] {
  const next = mulberry32(seed);
  return messages.filter(() => next() / 2 ** 32 >= share);
}
