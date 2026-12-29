import { describe, expect, it } from "vitest";
import { blockedWord } from "../src/stats/blocked.ts";
import { facts, phrase, pickInsights, toneOf } from "../src/stats/insights.ts";
import { PHRASES, type Trigger } from "../src/stats/phrases.ts";
import { buildReport, type Report } from "../src/stats/report.ts";
import { assignRoles } from "../src/stats/roles.ts";
import { randomChat, script } from "./helpers.ts";

const all = Object.entries(PHRASES) as [Trigger, [string, string][]][];
const reports: Report[] = Array.from({ length: 500 }, (_, seed) =>
  buildReport(randomChat(seed), { out: [], hidden: {} }),
);

describe("the phrase library", () => {
  it("has 120 templates in both languages, without repeats", () => {
    const pairs = all.flatMap(([, list]) => list);
    expect(pairs).toHaveLength(120);
    expect(new Set(pairs.map((p) => p[0])).size).toBe(120);
    expect(new Set(pairs.map((p) => p[1])).size).toBe(120);
  });
  it("contains no blocked word in either language", () => {
    for (const text of all.flatMap(([, list]) => list.flat()))
      expect([text, blockedWord(text)]).toEqual([text, null]);
  });
  it("uses slots its trigger provides, and the same facts in both languages", () => {
    const provided = new Map<string, Set<string>>();
    for (const report of reports)
      for (const row of facts(report))
        for (const [trigger, slots] of row) provided.set(trigger, new Set(["name", ...Object.keys(slots)]));
    for (const [trigger, list] of all) {
      expect([trigger, provided.has(trigger)]).toEqual([trigger, true]);
      for (const pair of list) {
        const [en, fr] = pair.map(
          (text) => new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] as string)),
        );
        expect([trigger, [...(en as Set<string>)].sort()]).toEqual([
          trigger,
          [...(fr as Set<string>)].sort(),
        ]);
        for (const slot of en as Set<string>)
          expect([trigger, provided.get(trigger)?.has(slot)]).toEqual([trigger, true]);
        expect(en).toContain("name");
      }
    }
  });
});

describe("kindness rules, on 500 random groups", () => {
  it("says something kind about everyone before anything playful", () => {
    for (const report of reports) {
      const insights = pickInsights(report);
      report.members.forEach((_, who) => {
        const mine = insights.filter((i) => i.who === who);
        expect(mine[0]?.tone).toBe("warm");
      });
    }
  });
  it("never teases the same person twice, and never names a second person when teasing", () => {
    for (const report of reports) {
      const teased = pickInsights(report).filter((i) => i.tone === "tease");
      expect(new Set(teased.map((i) => i.who)).size).toBe(teased.length);
      expect(teased.every((i) => i.slots.other === undefined)).toBe(true);
    }
  });
  it("fills every slot, contains no blocked word, and says the same thing every time", () => {
    for (const report of reports) {
      const insights = pickInsights(report);
      expect(pickInsights(report)).toEqual(insights);
      for (const insight of insights)
        for (const lang of ["en", "fr"] as const) {
          const text = phrase(insight, report, lang);
          expect(text).not.toMatch(/[{}]|undefined|NaN|Infinity/);
          expect(text).toContain(report.members[insight.who]?.name);
        }
    }
  });
  it("only claims records that are true", () => {
    for (const report of reports)
      facts(report).forEach((row, who) => {
        const me = report.members[who] as Report["members"][number];
        if (row.has("voice"))
          expect(report.members.every((m, i) => i === who || m.messages < me.messages)).toBe(true);
        if (row.has("fastest")) {
          const times = report.pairs.filter((p) => p.count >= 5).map((p) => p.medianMinutes ?? Infinity);
          expect(Math.round(Math.min(...times) * 10) / 10).toBe(row.get("fastest")?.mins);
        }
      });
  });
  it("knows which triggers are playful", () => {
    expect(all.filter(([t]) => toneOf(t) === "tease")).toHaveLength(6);
  });
});

describe("roles", () => {
  const line = (n: number, who: string, text: string, day = 6) =>
    Array.from(
      { length: n },
      (_, i) => `2025-01-${String(day).padStart(2, "0")} 10:${String(i).padStart(2, "0")} ${who}: ${text}`,
    );
  const roles = (lines: string[]) => {
    const report = buildReport(script(lines.sort().join("\n")), { out: [], hidden: {} });
    return Object.fromEntries(assignRoles(report).map((r) => [r.role, report.members[r.who]?.name]));
  };
  it("go to the highest value", () => {
    expect(
      roles([
        ...line(12, "Ann", "a long message with many words"),
        ...line(12, "Bob", "wow!!!", 7),
        ...line(12, "Cat", "[media]", 8),
      ]),
    ).toMatchObject({
      essayist: "Ann",
      hype: "Bob",
      archivist: "Cat",
    });
  });
  it("break ties by name and stay empty when nobody stands out", () => {
    const tied = [...line(12, "Bob", "hey!"), ...line(12, "Ann", "hey!", 7), ...line(12, "Cat", "hello", 8)];
    expect(roles(tied)).toMatchObject({ hype: "Ann" });
    expect(roles(tied).archivist).toBeUndefined();
    expect(roles(tied).owl).toBeUndefined();
  });
  it("ignore members with a handful of messages", () => {
    expect(
      roles([
        ...line(12, "Ann", "hi"),
        ...line(12, "Bob", "hi there", 7),
        ...line(2, "Cat", "one very long message indeed", 8),
      ]).essayist,
    ).toBe("Bob");
  });
  it("are the same on every run, whatever the order of ties", () => {
    for (const report of reports.slice(0, 50)) expect(assignRoles(report)).toEqual(assignRoles(report));
  });
});
