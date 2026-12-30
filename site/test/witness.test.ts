import { describe, expect, it } from "vitest";
import { CELLS, decode, examine, REACH, toggle, WITNESS_BYTES, witness } from "../src/consent/witness.ts";
import { parseText } from "../src/parse/detect.ts";
import type { Message } from "../src/parse/types.ts";
import { mulberry32 } from "../src/stats/random.ts";
import { exportAs, randomChat } from "./helpers.ts";

const SALT = "AAECAwQFBgcICQoLDA0ODw";
const DAY = 86_400_000;
const chat = randomChat(4, 900);
const NAME = [...new Set(chat.map((m) => m.author))].sort(
  (a, b) => chat.filter((m) => m.author === b).length - chat.filter((m) => m.author === a).length,
)[0] as string;
const own = chat.filter((m) => m.author === NAME && m.kind === "text");
const seen = (uploader: Message[], member: Message[], name = NAME) =>
  examine(member, SALT, name, witness(uploader, SALT, [name])[0] as string);
const forged = (n: number, at = (own[own.length - 1] as Message).t): Message[] =>
  Array.from({ length: n }, (_, i) => ({ t: at, author: NAME, text: `I owe you ${i} euros`, kind: "text" }));

describe("the table", () => {
  it("gives back exactly the keys it holds, or nothing", () => {
    const next = mulberry32(5);
    for (let round = 0; round < 500; round++) {
      const keys = new Set(Array.from({ length: next() % 60 }, () => next() >>> 0));
      const table = new Uint32Array(CELLS * 2);
      for (const key of keys) toggle(table, key);
      const found = decode(table);
      if (found) expect(new Set(found)).toEqual(keys);
      else expect(keys.size).toBeGreaterThan(1);
    }
  });
  it("ends on random input instead of looping", () => {
    const next = mulberry32(9);
    for (let i = 0; i < 300; i++) decode(Uint32Array.from({ length: CELLS * 2 }, () => next() >>> 0));
  });
});

describe("cross-examination", () => {
  it("finds nothing when both copies agree, whichever phone wrote them", async () => {
    const read = async (style: "ios" | "android" | "us") => (await parseText(exportAs(style, chat))).messages;
    const [a, b, c] = [await read("ios"), await read("android"), await read("us")];
    for (const other of [b, c])
      expect(seen(a, other)).toMatchObject({
        verdict: "same",
        foreign: 0,
        missing: 0,
        earlierUnclear: false,
      });
  });
  it.each([1, 2, 7])("counts %i messages put in a member's mouth", (n) => {
    expect(seen([...chat, ...forged(n)], chat)).toMatchObject({ verdict: "differs", foreign: n, missing: 0 });
  });
  it("sees one changed word as one foreign and one missing message", () => {
    const target = own.find((m) => own.filter((x) => x.text === m.text).length === 1) as Message;
    const edited = chat.map((m) => (m === target ? { ...m, text: `${m.text} not` } : m));
    expect(seen(edited, chat)).toMatchObject({ verdict: "differs", foreign: 1, missing: 1 });
  });
  it("does not blame the uploader for messages they deleted, or for ones written since", () => {
    const gone = new Set(own.slice(5, 8));
    expect(
      seen(
        chat.filter((m) => !gone.has(m)),
        chat,
      )?.verdict,
    ).toBe("same");
    const later = forged(3, (chat[chat.length - 1] as Message).t + 3 * DAY);
    expect(seen(chat, [...chat, ...later])).toMatchObject({ verdict: "same", foreign: 0 });
  });
  it("does not blame a clock in another time zone", () => {
    for (const hours of [-11, 9, 14]) {
      const moved = chat.map((m) => ({ ...m, t: m.t + hours * 3_600_000 }));
      expect(seen(chat, moved)?.foreign).toBe(0);
    }
  });
  it("notices a forged message that repeats something the member did write", () => {
    const again = own[own.length - 1] as Message;
    expect(seen([...chat, again], chat)).toMatchObject({ verdict: "differs", foreign: 1, missing: 0 });
    expect(seen(chat, [...chat, again])).toMatchObject({ verdict: "same", foreign: 0, missing: 1 });
  });
  it("never clears a copy with many forged messages", () => {
    const finding = seen([...chat, ...forged(400)], chat);
    expect(finding?.verdict).toBe("unclear");
  });
  it("admits it when only a recent part can be compared", () => {
    const start = (chat[0] as Message).t;
    const long: Message[] = Array.from({ length: 800 }, (_, i) => ({
      t: start + i * DAY,
      author: NAME,
      text: `diary page ${i}`,
      kind: "text",
    }));
    const old = forged(300, start + 10 * DAY);
    expect(seen([...long, ...old], long)).toMatchObject({ verdict: "same", earlierUnclear: true });
    // A member whose export starts late is compared over a shorter period, without false alarms.
    const late = seen(long, long.slice(500));
    expect(late).toMatchObject({ verdict: "same", foreign: 0, earlierUnclear: false });
    expect(late?.since).toBeGreaterThan(start + 700 * DAY);
    expect(seen(long, long.slice(780))).toMatchObject({ verdict: "short", foreign: 0, since: null });
  });
  it("says when the chosen name wrote nothing in this export", () => {
    expect(examine(chat, SALT, "Nobody", witness(chat, SALT, ["Nobody"])[0] as string)?.verdict).toBe(
      "stranger",
    );
  });
  it("refuses damaged sketches", () => {
    for (const bad of ["", "%%%", "AAAA"]) expect(examine(chat, SALT, NAME, bad)).toBeNull();
  });
});

it("a sketch hides how much a member wrote and when the chat took place", () => {
  const silent = witness(chat, SALT, ["Nobody"])[0] as string;
  const busy = witness(chat, SALT, [NAME])[0] as string;
  expect([silent.length, busy.length]).toEqual([3083, 3083]);
  expect(WITNESS_BYTES).toBe(8 + REACH.length * CELLS * 8);
  const header = (s: string) => s.slice(0, 10);
  expect(header(busy)).not.toBe(header(silent));
  expect(header(busy)).not.toBe(header(witness(chat, "BBECAwQFBgcICQoLDA0ODw", [NAME])[0] as string));
});
