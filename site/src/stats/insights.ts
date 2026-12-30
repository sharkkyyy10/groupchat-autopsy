import type { Lang } from "../i18n.ts";
import type { Stretch } from "./jokes.ts";
import { PHRASES, type Trigger } from "./phrases.ts";
import { mulberry32 } from "./random.ts";
import type { MemberReport, Report } from "./report.ts";
import { eligible } from "./roles.ts";

type Slots = Partial<Record<"other" | "n" | "mins" | "percent" | "rate" | "emoji" | "word", string | number>>;

export interface Insight {
  who: number;
  tone: "warm" | "tease";
  trigger: Trigger;
  /** Position in the trigger's phrase list. */
  phrase: number;
  slots: Slots;
}

export const toneOf = (trigger: Trigger): Insight["tone"] => (trigger.startsWith("tease") ? "tease" : "warm");

/** The index of the single highest value, or -1 when there is a tie or nothing above zero. */
function leader(values: number[]): number {
  const best = Math.max(0, ...values);
  return best > 0 && values.filter((v) => v === best).length === 1 ? values.indexOf(best) : -1;
}

const percent = (share: number) => Math.round(share * 100);

/** Every statement that is true of each member, with its numbers. A superlative is only used without a tie. */
export function facts(report: Report): Map<Trigger, Slots>[] {
  const { members, pairs, graph } = report;
  const rows = members.map(() => new Map<Trigger, Slots>());
  const say = (who: number, trigger: Trigger, slots: Slots = {}) => rows[who]?.set(trigger, slots);
  const lead = (
    trigger: Trigger,
    value: (m: MemberReport, i: number) => number,
    slots: (m: MemberReport, i: number) => Slots | null,
  ) => {
    const who = leader(members.map((m, i) => (eligible(m) ? value(m, i) : 0)));
    const filled = who >= 0 ? slots(members[who] as MemberReport, who) : null;
    if (filled) say(who, trigger, filled);
  };
  const others = (m: MemberReport) => m.attracted / Math.max(1, m.starts);
  const morning = (m: MemberReport) =>
    m.heat.reduce((sum, n, slot) => (slot % 24 >= 5 && slot % 24 < 9 ? sum + n : sum), 0) / m.messages;
  const received = members.map((_, i) => pairs.reduce((sum, p) => (p.to === i ? sum + p.count : sum), 0));

  lead(
    "starter",
    (m) => m.starts,
    (m) => (m.starts > 1 ? { n: m.starts } : null),
  );
  lead(
    "magnet",
    (m) => (m.starts >= 3 ? others(m) : 0),
    (m) => (others(m) >= 1.5 ? { n: Math.round(others(m)) } : null),
  );
  lead(
    "glue",
    (_, i) => graph.centrality[i] as number,
    () => (graph.edges.length > 1 ? {} : null),
  );
  lead(
    "streak",
    (m) => m.streak,
    (m) => (m.streak >= 3 ? { n: m.streak } : null),
  );
  lead(
    "essay",
    (m) => m.wordsPerMessage,
    (m) => (m.wordsPerMessage >= 6 ? { n: Math.round(m.wordsPerMessage) } : null),
  );
  lead(
    "concise",
    (m) => (m.words > 0 ? 1 / m.wordsPerMessage : 0),
    (m) => (m.wordsPerMessage < 6 && m.wordsPerMessage >= 1.5 ? { n: Math.round(m.wordsPerMessage) } : null),
  );
  lead(
    "media",
    (m) => m.mediaShare,
    (m) =>
      m.mediaShare >= 0.05 &&
      members.every((o) => o === m || o.mediaShare * o.messages < m.mediaShare * m.messages)
        ? { percent: percent(m.mediaShare) }
        : null,
  );
  lead(
    "voice",
    (m) => m.messages,
    (m) => ({ percent: percent(m.share) }),
  );
  lead("early", morning, (m) => (morning(m) >= 0.1 ? { percent: percent(morning(m)) } : null));
  lead(
    "closer",
    (m) => m.closes,
    (m) => (m.closes > 1 ? { n: m.closes } : null),
  );
  lead(
    "answered",
    (_, i) => received[i] as number,
    (_, i) => ((received[i] as number) > 1 ? { n: received[i] as number } : null),
  );

  const timed = pairs.filter((p) => p.count >= 5 && p.medianMinutes !== null);
  const quickest = timed.reduce<(typeof timed)[number] | null>(
    (a, b) => (!a || (b.medianMinutes as number) < (a.medianMinutes as number) ? b : a),
    null,
  );
  if (
    quickest &&
    timed.length > 1 &&
    timed.filter((p) => p.medianMinutes === quickest.medianMinutes).length === 1
  ) {
    const mins = Math.round((quickest.medianMinutes as number) * 10) / 10;
    if (mins >= 0.1) say(quickest.from, "fastest", { other: name(report, quickest.to), mins });
  }
  const strongest = leader(graph.edges.map((e) => e.weight));
  const edge = graph.edges[strongest];
  if (edge && edge.weight >= 5 && graph.edges.length > 1) {
    say(edge.a, "duo", { other: name(report, edge.b), n: edge.weight });
    say(edge.b, "duo", { other: name(report, edge.a), n: edge.weight });
  }
  const stretch = report.stretches.reduce<Stretch | null>(
    (a, b) => (!a || b.letters > a.letters ? b : a),
    null,
  );

  members.forEach((m, i) => {
    say(i, "presence", { n: m.messages });
    const favourite = m.emoji[0];
    if (favourite && favourite.count >= 3) say(i, "emoji", { emoji: favourite.emoji, n: favourite.count });
    const byDay = Array.from({ length: 7 }, (_, d) =>
      m.heat.slice(d * 24, d * 24 + 24).reduce((a, b) => a + b, 0),
    );
    if (byDay.every((n) => n > 0)) say(i, "week");
    const weekend = ((byDay[5] as number) + (byDay[6] as number)) / Math.max(1, m.messages);
    if (eligible(m) && weekend >= 0.4) say(i, "weekend", { percent: percent(weekend) });
    if (members.length > 3 && pairs.filter((p) => p.from === i).length === members.length - 1)
      say(i, "everyone", { n: members.length - 1 });

    if (m.quiet && m.messages > 1) say(i, "teaseQuiet", { n: m.messages });
    if (!eligible(m)) return;
    if (m.owl >= 0.15) say(i, "teaseOwl", { percent: percent(m.owl) });
    if (m.wordsPerMessage >= 15) say(i, "teaseEssay", { n: Math.round(m.wordsPerMessage) });
    if (m.hype >= 0.8) say(i, "teaseHype", { rate: Math.round(m.hype * 10) / 10 });
    if (m.share >= 0.4 && members.length > 2) say(i, "teaseVoice", { percent: percent(m.share) });
  });
  if (stretch) say(stretch.longestBy, "teaseStretch", { word: stretch.longest, n: stretch.letters });
  return rows;
}

const name = (report: Report, who: number): string => (report.members[who] as MemberReport).name;

const WARM_EACH = 2;

/**
 * Picks what to say about each member: one or two kind things first, then at most one playful one. Everyone gets the
 * plain "presence" line when nothing else is true of them. The choice is seeded by the report, so it never changes.
 */
export function pickInsights(report: Report): Insight[] {
  const random = mulberry32(report.messages * 31 + report.members.length);
  const used = new Set<string>();
  const shuffle = (list: Trigger[]) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = random() % (i + 1);
      [list[i], list[j]] = [list[j] as Trigger, list[i] as Trigger];
    }
    return list;
  };
  const phraseFor = (trigger: Trigger): number => {
    const size = PHRASES[trigger].length;
    const start = random() % size;
    for (let k = 0; k < size; k++) {
      const pick = (start + k) % size;
      if (!used.has(`${trigger}${pick}`)) {
        used.add(`${trigger}${pick}`);
        return pick;
      }
    }
    return start;
  };
  return facts(report).flatMap((known, who) => {
    if (report.members[who]?.shielded) return [];
    const all = [...known.keys()];
    const special = shuffle(all.filter((t) => toneOf(t) === "warm" && t !== "presence"));
    const warm = special.length > 0 ? special.slice(0, WARM_EACH) : (["presence"] as Trigger[]);
    const tease = shuffle(all.filter((t) => toneOf(t) === "tease")).slice(0, 1);
    return [...warm, ...tease].map((trigger) => ({
      who,
      tone: toneOf(trigger),
      trigger,
      phrase: phraseFor(trigger),
      slots: known.get(trigger) as Slots,
    }));
  });
}

export function phrase(insight: Insight, report: Report, lang: Lang): string {
  const pair = PHRASES[insight.trigger][insight.phrase] as [string, string];
  const slots: Record<string, string | number | undefined> = {
    name: name(report, insight.who),
    ...insight.slots,
  };
  const format = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });
  return pair[lang === "fr" ? 1 : 0].replace(/\{(\w+)\}/g, (_, slot: string) => {
    const value = slots[slot];
    return typeof value === "number" ? format.format(value) : (value ?? "");
  });
}
