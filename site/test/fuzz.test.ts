import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readInvite } from "../src/consent/room.ts";
import { type ByteStream, openExport, parseStream, parseText } from "../src/parse/detect.ts";
import { ParseError } from "../src/parse/types.ts";
import { mulberry32 } from "../src/stats/random.ts";
import { analyze } from "../src/stats/report.ts";
import { exportAs, randomChat } from "./helpers.ts";

const folder = new URL("./fixtures/exports/", import.meta.url);
const seeds = [
  ...readdirSync(folder)
    .filter((f) => /\.(txt|json|zip)$/.test(f))
    .map((f) => new Uint8Array(readFileSync(new URL(f, folder)))),
  new TextEncoder().encode(exportAs("ios", randomChat(3, 60))),
];
const NASTY = [
  "__proto__",
  "constructor",
  "\u202e",
  "\u0000",
  "\ud800",
  "[1/1/1, 0:00] ",
  "9999-12-31T23:59:59",
  ": ",
  "\n",
];

/** Flips, cuts, repeats and inserts bytes the way damaged and hostile files do. */
function damage(bytes: Uint8Array, next: () => number): Uint8Array<ArrayBuffer> {
  let out = [...bytes];
  for (let i = 1 + (next() % 6); i > 0; i--) {
    const at = next() % (out.length + 1);
    const kind = next() % 4;
    if (kind === 0) out[at] = next() % 256;
    else if (kind === 1) out = out.slice(0, at);
    else if (kind === 2) out.splice(at, 0, ...out.slice(at, at + (next() % 200)));
    else out.splice(at, 0, ...new TextEncoder().encode(NASTY[next() % NASTY.length]));
  }
  return Uint8Array.from(out);
}

describe("damaged exports", () => {
  it("either parse or are refused with a reason, and what parses can be analysed", async () => {
    const next = mulberry32(2026);
    let parsed = 0;
    let slowest = 0;
    for (let i = 0; i < 1500; i++) {
      const file = new Blob([damage(seeds[i % seeds.length] as Uint8Array, next)]);
      const begin = performance.now();
      try {
        const { stream } = await openExport(file);
        const { messages } = await parseStream(stream);
        const report = analyze(messages, { out: [], hidden: {} }, messages[0]?.author ?? null).report;
        expect(Number.isFinite(report.from) && Number.isFinite(report.to)).toBe(true);
        parsed++;
      } catch (error) {
        if (!(error instanceof ParseError)) throw error;
      }
      slowest = Math.max(slowest, performance.now() - begin);
    }
    expect(parsed).toBeGreaterThan(300);
    expect(slowest).toBeLessThan(2000);
  });
  it("cannot stretch the time line until the page hangs", async () => {
    const begin = performance.now();
    const people = Array.from({ length: 40 }, (_, i) => `0${1 + (i % 9)}/13/2024, 10:00 - P${i}: hi`);
    const { messages } = await parseText(
      [`01/13/1000, 10:00 - Old: hi`, ...people, "01/13/9999, 10:00 - Far: hi"].join("\n"),
    );
    const { report } = analyze(messages, { out: [], hidden: {} }, null);
    expect(report.quarters.length).toBeLessThan(400);
    expect(performance.now() - begin).toBeLessThan(2000);
  });
  it("cannot hide in one endless line", async () => {
    const chunk = new Uint8Array(1024 * 1024).fill(97);
    let left = 150;
    const stream: ByteStream = new ReadableStream({
      pull: (c) => (left-- > 0 ? c.enqueue(chunk) : c.close()),
    });
    await expect(parseStream(stream)).rejects.toMatchObject({ reason: "unknown-format" });
    expect(left).toBeGreaterThan(130);
  });
  it("cannot make a member called __proto__ disappear or break the report", async () => {
    const { messages } = await parseText(
      "13/01/2025, 10:00 - __proto__: hello there\n13/01/2025, 10:01 - constructor: hi\n13/01/2025, 10:02 - Ann: yes",
    );
    const hidden = Object.fromEntries([["__proto__", "Member A"]]);
    const { report } = analyze(messages, { out: ["constructor"], hidden }, "Ann");
    expect(report.members.map((m) => m.name)).toEqual(["Ann", "Member A"]);
  });
});

it("random invite links never throw", () => {
  const next = mulberry32(7);
  for (let i = 0; i < 3000; i++) {
    const noise = String.fromCharCode(...Array.from({ length: next() % 80 }, () => 32 + (next() % 95)));
    expect(readInvite(`#r=abcdEFGH0123-_xy&s=AAECAwQFBgcICQoLDA0ODw&n=${noise}`)).toBeNull();
  }
});
