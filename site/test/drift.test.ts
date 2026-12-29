import { describe, expect, it } from "vitest";
import { applyChoices } from "../src/stats/chat.ts";
import { fadingBonds, mannKendall } from "../src/stats/drift.ts";
import { analyze } from "../src/stats/report.ts";
import { driftResults, pairOverTime } from "../tools/results.ts";
import { randomChat } from "./helpers.ts";

describe("Mann–Kendall", () => {
  it("is exact for short series without ties", () => {
    // Of the 4! orders of four values only one falls all the way.
    expect(mannKendall([4, 3, 2, 1])).toEqual({ s: -6, p: expect.closeTo(1 / 24, 12) });
    expect(mannKendall([1, 2, 3, 4])).toEqual({ s: 6, p: expect.closeTo(1, 12) });
    // One swap: 1 order with six falling pairs, 3 with five.
    expect(mannKendall([4, 3, 1, 2])).toEqual({ s: -4, p: expect.closeTo(4 / 24, 12) });
    expect(mannKendall([5, 4, 3, 2, 1]).p).toBeCloseTo(1 / 120, 12);
  });
  it("matches counting every order by brute force", () => {
    const orders = (list: number[]): number[][] =>
      list.length < 2
        ? [list]
        : list.flatMap((v, i) => orders(list.toSpliced(i, 1)).map((rest) => [v, ...rest]));
    const all = orders([1, 2, 3, 4, 5, 6]).map((o) => mannKendall(o));
    for (const { s, p } of all.slice(0, 200))
      expect(p).toBeCloseTo(all.filter((o) => o.s <= s).length / all.length, 12);
  });
  it("corrects for ties", () => {
    // S = -9, variance = (5·4·15 − 2·1·9)/18 = 15.667, z = 8/3.958 = 2.021, upper tail 0.02163.
    const { s, p } = mannKendall([5, 4, 4, 2, 1]);
    expect(s).toBe(-9);
    expect(p).toBeCloseTo(0.02163, 4);
    expect(mannKendall([1, 1, 1, 1]).p).toBe(1);
  });
});

describe("the drift radar", () => {
  const bonds = (
    messages: ReturnType<typeof pairOverTime>,
    me: string | null,
    hidden = {},
    out: string[] = [],
  ) => fadingBonds(applyChoices(messages, { out, hidden }), me);

  it("tells fading bonds from stable ones", () => {
    const { fadingFast, stable } = driftResults();
    expect(fadingFast.listed).toBeGreaterThanOrEqual(0.95);
    expect(stable.listed).toBeLessThanOrEqual(0.05);
  });
  it("needs four quarters", () => {
    const start = Date.UTC(2023, 0, 1);
    const three = pairOverTime(1, 0.3).filter((m) => m.t < start + 270 * 86_400_000);
    expect(bonds(three, "Ada")).toEqual([]);
  });
  it("only ever looks at the uploader's own bonds", () => {
    const chat = pairOverTime(3, 0.65);
    expect(bonds(chat, "Ada").map((b) => b.name)).toContain("Bea");
    // For Cem, the bond between Ada and Bea does not exist.
    for (const bond of bonds(chat, "Cem")) expect(["Ada", "Bea", "Dov"]).toContain(bond.name);
    expect(JSON.stringify(bonds(chat, null))).toBe("[]");
    expect(bonds(chat, "Nobody")).toEqual([]);
  });
  it("leaves out everyone who said no or is hidden, whatever the group", () => {
    let listed = 0;
    for (let seed = 0; seed < 150; seed++) {
      const chat = seed % 2 ? pairOverTime(seed, 0.6) : randomChat(seed, 400);
      const names = [...new Set(chat.map((m) => m.author))];
      const [me, no, quiet] = names as [string, string, string | undefined];
      const open = analyze(chat, { out: [], hidden: {} }, me).fading;
      listed += open.length;
      const { fading, report } = analyze(
        chat,
        { out: [no], hidden: quiet ? { [quiet]: "Member A" } : {} },
        me,
      );
      for (const bond of fading) {
        expect([no, quiet, "Member A", me]).not.toContain(bond.name);
        expect(report.members[bond.who]?.name).toBe(bond.name);
      }
      expect(bonds(chat, me, { [no]: "Member A" }).every((b) => b.name !== no && b.name !== "Member A")).toBe(
        true,
      );
    }
    expect(listed).toBeGreaterThan(50);
  });
  it("says nothing to an uploader who is hidden or left out", () => {
    const chat = pairOverTime(3, 0.5);
    expect(bonds(chat, "Ada", { Ada: "Member A" })).toEqual([]);
    expect(bonds(chat, "Ada", {}, ["Ada"])).toEqual([]);
  });
});
