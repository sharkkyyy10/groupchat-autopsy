import { describe, expect, it } from "vitest";
import { buildCards } from "../src/render/cards.ts";
import { lapSeconds } from "../src/render/solar.ts";
import { wrap } from "../src/render/text.ts";
import { orbits, scenes } from "../src/render/timelapse.ts";
import { buildReport } from "../src/stats/report.ts";
import { en } from "../src/strings/en.ts";
import { randomChat } from "./helpers.ts";

const ctx = { measureText: (text: string) => ({ width: [...text].length }) as TextMetrics };

describe("text layout", () => {
  it("wraps at words and cuts only words that cannot fit", () => {
    expect(wrap(ctx, "the shape of the group", 10)).toEqual(["the shape", "of the", "group"]);
    expect(wrap(ctx, "a hippopotamus", 5)).toEqual(["a", "hippo", "potam", "us"]);
    expect(wrap(ctx, "", 5)).toEqual([]);
  });
});

describe("the solar system", () => {
  it("puts central members on inner orbits, proportionally to 1 / centrality", () => {
    expect(orbits([0.5, 0.25, 0.4], [true, true, true])).toEqual([0, 1, 0.25]);
  });
  it("keeps one outlier from squeezing the others, and absent members outside", () => {
    const [a, b, c, far, absent] = orbits(
      [0.3, 0.25, 0.2, 0.01, 0.3],
      [true, true, true, true, false],
    ) as number[];
    expect([a, far, absent]).toEqual([0, 1, 1]);
    expect(c as number).toBeGreaterThan(0.2);
    expect(b as number).toBeLessThan(c as number);
  });
  it("has a lap time for every hour, shortest at 5 in the morning", () => {
    const laps = Array.from({ length: 24 }, (_, h) => lapSeconds(h));
    expect([Math.min(...laps), Math.max(...laps), laps[5]]).toEqual([40, 86, 40]);
  });
  it("shows each quarter and then the whole chat", () => {
    const report = buildReport(randomChat(3), { out: [], hidden: {} });
    const list = scenes(report);
    expect(list).toHaveLength(report.quarters.length + 1);
    for (const { bodies, links } of list) {
      expect(bodies.every((b) => b.orbit >= 0 && b.orbit <= 1)).toBe(true);
      expect(links.every((l) => l.pull > 0 && l.pull <= 1)).toBe(true);
    }
  });
});

it("cards describe themselves in words", () => {
  for (let seed = 0; seed < 30; seed++)
    for (const card of buildCards(buildReport(randomChat(seed), { out: [], hidden: {} }), en, "en"))
      expect(card.text).not.toMatch(/undefined|NaN/);
});
