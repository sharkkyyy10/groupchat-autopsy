import { cleanName } from "../parse/normalize.ts";
import type { Message } from "../parse/types.ts";
import { compareNames } from "./order.ts";

/** One message by a member who may be counted. `who` indexes `Chat.members`. */
export interface Entry {
  t: number;
  who: number;
  text: string;
  media: boolean;
  /** The member answered with an explicit reply, when the export says so. */
  answers?: number;
}

export interface Member {
  /** The name to show: the real one, or an alias such as "Member A". */
  name: string;
  hidden: boolean;
  /** Counted, but given no role and no description. */
  shielded?: true;
}

export interface Chat {
  members: Member[];
  entries: Entry[];
  /** Name parts that must not surface in phrases: those of everyone who opted out or is hidden. */
  secrets: Set<string>;
}

/** What the group decided. Names are the ones in the uploader's export. */
export interface Choices {
  /** Excluded from every statistic. */
  out: string[];
  /** Counted, but shown under an alias. */
  hidden: Record<string, string>;
  /** Hidden members about whom nothing personal may be said. */
  shielded?: string[];
}

export const fold = (text: string): string => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

export const nameParts = (name: string): string[] =>
  fold(name)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((part) => part.length >= 2);

/**
 * Applies the group's choices before anything is computed. A member who opted out is removed here, so no later step
 * can see them, and hidden members only have an alias from here on.
 */
export function applyChoices(messages: Message[], choices: Choices): Chat {
  const out = new Set(choices.out.map(cleanName));
  const hidden = new Map(Object.entries(choices.hidden).map(([name, alias]) => [cleanName(name), alias]));
  const shielded = new Set(choices.shielded?.map(cleanName));
  const kept = messages.filter((m) => m.kind !== "system" && !out.has(m.author));

  const members = [...new Set(kept.map((m) => m.author))]
    .map((real) => ({
      real,
      name: hidden.get(real) ?? real,
      hidden: hidden.has(real),
      ...(shielded.has(real) && { shielded: true as const }),
    }))
    .sort((a, b) => compareNames(a.name, b.name));
  const index = new Map(members.map((m, i) => [m.real, i]));
  const authorOf = new Map<number, number>();
  for (const m of kept) if (m.id !== undefined) authorOf.set(m.id, index.get(m.author) as number);

  const entries = kept.map((m): Entry => {
    const who = index.get(m.author) as number;
    const entry: Entry = { t: m.t, who, text: m.text, media: m.kind === "media" };
    const target = m.replyTo === undefined ? undefined : authorOf.get(m.replyTo);
    if (target !== undefined && target !== who) entry.answers = target;
    return entry;
  });
  // Exports are in order except around clock changes. The sort is stable, so equal times keep their order.
  if (entries.some((e, i) => i > 0 && e.t < (entries[i - 1] as Entry).t)) entries.sort((a, b) => a.t - b.t);

  const secrets = new Set([...out, ...hidden.keys()].flatMap(nameParts));
  return { members: members.map(({ real: _, ...member }) => member), entries, secrets };
}
