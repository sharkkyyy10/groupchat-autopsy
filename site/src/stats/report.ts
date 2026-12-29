import type { Message } from "../parse/types.ts";
import { applyChoices, type Chat, type Choices, type Entry, type Member } from "./chat.ts";
import { type FadingBond, fadingBonds } from "./drift.ts";
import { type EmojiUse, emojiUse } from "./emoji.ts";
import { buildGraph, type Graph, type Quarter, timelapse } from "./graph.ts";
import { type Joke, runningJokes, type Stretch, stretches } from "./jokes.ts";
import { type Pair, replies } from "./replies.ts";
import { type Rhythm, rhythm } from "./rhythm.ts";
import { type Threads, threads } from "./threads.ts";
import { quietMembers, type Volume, volume } from "./volume.ts";

export interface MemberReport extends Member, Volume, Rhythm, Threads {
  emoji: EmojiUse["top"];
  hype: number;
  quiet: boolean;
}

export interface Report {
  messages: number;
  from: number;
  to: number;
  threads: number;
  members: MemberReport[];
  pairs: Pair[];
  graph: Graph;
  quarters: Quarter[];
  jokes: Joke[];
  stretches: Stretch[];
}

export interface Analysis {
  report: Report;
  fading: FadingBond[];
}

/** Every statistic of a chat. Pure: the same messages and choices always give the same report. */
export const buildReport = (messages: Message[], choices: Choices): Report =>
  reportOn(applyChoices(messages, choices));

/** The report, plus the uploader's own fading bonds, which are for their eyes only and never part of a card. */
export function analyze(messages: Message[], choices: Choices, uploader: string | null): Analysis {
  const chat = applyChoices(messages, choices);
  return { report: reportOn(chat), fading: fadingBonds(chat, uploader) };
}

function reportOn(chat: Chat): Report {
  const volumes = volume(chat);
  const rhythms = rhythm(chat);
  const threadRows = threads(chat);
  const emoji = emojiUse(chat);
  const quiet = quietMembers(chat);
  const pairs = replies(chat);
  return {
    messages: chat.entries.length,
    from: chat.entries[0]?.t ?? 0,
    to: (chat.entries[chat.entries.length - 1] as Entry | undefined)?.t ?? 0,
    threads: threadRows.reduce((sum, row) => sum + row.starts, 0),
    members: chat.members.map((member, i) => ({
      ...member,
      ...(volumes[i] as Volume),
      ...(rhythms[i] as Rhythm),
      ...(threadRows[i] as Threads),
      emoji: (emoji[i] as EmojiUse).top,
      hype: (emoji[i] as EmojiUse).hype,
      quiet: quiet[i] as boolean,
    })),
    pairs,
    graph: buildGraph(pairs, chat.members.length),
    quarters: timelapse(chat),
    jokes: runningJokes(chat),
    stretches: stretches(chat),
  };
}
