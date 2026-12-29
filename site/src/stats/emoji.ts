import type { Chat } from "./chat.ts";
import { compareNames } from "./order.ts";

export interface EmojiUse {
  /** Up to five favourites, most used first. Skin tones count as the same emoji. */
  top: { emoji: string; count: number }[];
  /** Emoji and exclamation marks per text message. */
  hype: number;
}

const CANDIDATE = /[\u00a9\u00ae\u203c-\u3299\ud83c-\ud83e]/;
const EMOJI = /\p{RGI_Emoji}/gv;
/** Stretches of text that can hold an emoji. The exact pattern is slow, so it only runs on these. */
const RUN =
  /(?:[\u00a9\u00ae\u203c-\u3299]|\u200d|\ufe0f|\u20e3|[#*0-9](?=\ufe0f)|[\ud83c-\ud83e][\udc00-\udfff]|\udb40[\udc00-\udfff])+/g;
const TONE = /[\u{1f3fb}-\u{1f3ff}]/gu;

export const emojiIn = (text: string): string[] =>
  CANDIDATE.test(text)
    ? (text.match(RUN) ?? []).flatMap((run) => (run.match(EMOJI) ?? []).map((e) => e.replace(TONE, "")))
    : [];

export function emojiUse(chat: Chat): EmojiUse[] {
  const rows = chat.members.map(() => ({ counts: new Map<string, number>(), marks: 0, texts: 0 }));
  for (const e of chat.entries) {
    if (e.media) continue;
    const row = rows[e.who] as (typeof rows)[number];
    row.texts++;
    for (const emoji of emojiIn(e.text)) {
      row.counts.set(emoji, (row.counts.get(emoji) ?? 0) + 1);
      row.marks++;
    }
    for (let i = e.text.indexOf("!"); i >= 0; i = e.text.indexOf("!", i + 1)) row.marks++;
  }
  return rows.map(({ counts, marks, texts }) => ({
    top: [...counts]
      .map(([emoji, count]) => ({ emoji, count }))
      .sort((a, b) => b.count - a.count || compareNames(a.emoji, b.emoji))
      .slice(0, 5),
    hype: marks / Math.max(1, texts),
  }));
}
