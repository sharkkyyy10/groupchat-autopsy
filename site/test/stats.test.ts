import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseText } from "../src/parse/detect.ts";
import { blockedWord } from "../src/stats/blocked.ts";
import { applyChoices } from "../src/stats/chat.ts";
import { emojiIn, emojiUse } from "../src/stats/emoji.ts";
import { communities, type Edge, pageRank, timelapse } from "../src/stats/graph.ts";
import { runningJokes, stretches, unstretch } from "../src/stats/jokes.ts";
import { median, replies } from "../src/stats/replies.ts";
import { buildReport } from "../src/stats/report.ts";
import { rhythm } from "../src/stats/rhythm.ts";
import { threads } from "../src/stats/threads.ts";
import { countWords, quietMembers, volume } from "../src/stats/volume.ts";
import { chatOf, NAMES, randomChat, script } from "./helpers.ts";

// 2025-01-06 is a Monday. Members sort as Ann 0, Bob 1, Cat 2.
const small = chatOf(`
  2025-01-06 10:00 Ann: who wants lunch
  2025-01-06 10:02 Bob: me
  2025-01-06 10:03 Bob: always
  2025-01-06 10:07 Ann: great 🎉!
  2025-01-06 10:30 Cat: [media]
  2025-01-06 13:30 Bob: hello again!!
  2025-01-07 02:00 Cat: awake 👍🏽 👍🏻
  2025-01-07 02:04 Ann: go to sleep
`);

describe("volume", () => {
  it("counts messages, words and media", () => {
    const [ann, bob, cat] = volume(small);
    expect(ann).toEqual({ messages: 3, share: 3 / 8, words: 8, wordsPerMessage: 8 / 3, mediaShare: 0 });
    expect(bob).toEqual({ messages: 3, share: 3 / 8, words: 4, wordsPerMessage: 4 / 3, mediaShare: 0 });
    expect(cat).toEqual({ messages: 2, share: 2 / 8, words: 3, wordsPerMessage: 3, mediaShare: 1 / 2 });
    expect([countWords(""), countWords("  a\n b\u00a0c ")]).toEqual([0, 3]);
  });

  it("calls a member quiet below 2%, if they show up on a busy day", () => {
    const busy = Array.from(
      { length: 120 },
      (_, i) => `2025-01-06 ${10 + Math.floor(i / 60)}:${String(i % 60).padStart(2, "0")} Ann: x`,
    );
    expect(quietMembers(chatOf([...busy, "2025-01-06 13:00 Bob: hi"].join("\n")))).toEqual([false, true]);
    expect(quietMembers(chatOf([...busy, "2025-02-06 13:00 Bob: hi"].join("\n")))).toEqual([false, false]);
  });
});

describe("replies", () => {
  it("counts an answer within 10 minutes of someone else's message", () => {
    // Bob→Ann 2 min, Ann→Bob 4 min, Ann→Cat 4 min. Cat's photo comes 23 minutes later, so it answers nobody.
    expect(replies(small)).toEqual([
      { from: 0, to: 1, count: 1, medianMinutes: 4 },
      { from: 0, to: 2, count: 1, medianMinutes: 4 },
      { from: 1, to: 0, count: 1, medianMinutes: 2 },
    ]);
  });
  it("trusts explicit replies over timing", () => {
    const messages = script(`
      2025-01-06 10:00 Ann: a
      2025-01-06 10:01 Bob: b
      2025-01-06 15:00 Cat: c
    `).map((m, i) => ({ ...m, id: i + 1, ...(i === 2 ? { replyTo: 1 } : {}) }));
    const found = replies(applyChoices(messages, { out: [], hidden: {} }));
    expect(found).toContainEqual({ from: 2, to: 0, count: 1, medianMinutes: null });
  });
  it("takes the middle of an even list", () => expect([median([4, 1, 2, 9]), median([])]).toEqual([3, null]));
});

describe("threads", () => {
  it("starts one after three hours of silence and credits the starter with the answers", () => {
    // 10:00 Ann, 13:30 Bob (three hours after 10:30), 02:00 Cat.
    expect(threads(small)).toEqual([
      { starts: 1, attracted: 3, closes: 1 },
      { starts: 1, attracted: 0, closes: 1 },
      { starts: 1, attracted: 1, closes: 1 },
    ]);
  });
});

describe("rhythm", () => {
  const [ann, bob, cat] = rhythm(small);
  it("files messages by weekday and hour, Monday first", () => {
    expect(ann?.heat[10]).toBe(2);
    expect(ann?.heat[24 + 2]).toBe(1);
    expect(ann?.heat.reduce((a, b) => a + b, 0)).toBe(3);
    expect(bob?.heat[13]).toBe(1);
  });
  it("measures nights, streaks and the middle of the day", () => {
    expect([ann?.owl, bob?.owl, cat?.owl]).toEqual([1 / 3, 0, 1 / 2]);
    expect([ann?.streak, bob?.streak, cat?.streak]).toEqual([2, 1, 2]);
    expect(bob?.medianHour).toBe(10);
  });
});

describe("emoji", () => {
  it("folds skin tones together and measures hype", () => {
    const [ann, bob, cat] = emojiUse(small);
    expect(cat?.top).toEqual([{ emoji: "👍", count: 2 }]);
    expect([ann?.hype, bob?.hype, cat?.hype]).toEqual([2 / 3, 2 / 3, 2]);
    expect(emojiIn("a 👩‍💻 family 🇫🇷 ❤️ 1 #")).toEqual(["👩‍💻", "🇫🇷", "❤️"]);
  });
});

describe("graph", () => {
  // Two tight triangles joined by one weak edge.
  const edges: Edge[] = [
    [0, 1, 9],
    [0, 2, 9],
    [1, 2, 9],
    [2, 3, 1],
    [3, 4, 9],
    [3, 5, 9],
    [4, 5, 9],
  ].map(([a, b, weight]) => ({ a, b, weight }) as Edge);

  it("finds both communities, and the same ones every time", () => {
    expect(communities(edges, 6)).toEqual([0, 0, 0, 1, 1, 1]);
    for (let seed = 0; seed < 20; seed++) {
      expect(communities(edges, 6, seed)).toEqual(communities(edges, 6, seed));
      expect(communities(edges, 6, seed)).toEqual([0, 0, 0, 1, 1, 1]);
    }
    expect(communities([], 3)).toEqual([0, 1, 2]);
  });

  it("ranks the centre of a star highest", () => {
    const star = [1, 2, 3].map((b) => ({ a: 0, b, weight: 2 }));
    const rank = pageRank(star, 5);
    expect(rank.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(rank[1]).toBeCloseTo(rank[3] as number, 9);
    // Solved by hand: with isolated member 4 sharing its rank, r4 = 0.15/5 + 0.85*r4/5, so r4 = 0.03/0.83.
    const r4 = 0.03 / 0.83;
    expect(rank[4]).toBeCloseTo(r4, 9);
    const centre = (r4 + 0.85 * 3 * r4) / (1 - 0.85 ** 2);
    expect(rank[0]).toBeCloseTo(centre, 9);
  });

  it("splits time into calendar quarters and keeps the empty ones", () => {
    const quarters = timelapse(
      chatOf(`
      2024-12-31 23:59 Ann: a
      2025-01-01 00:01 Bob: b
      2025-07-01 10:00 Ann: c
      2025-07-01 10:01 Bob: d
    `),
    );
    expect(quarters.map((q) => [q.label, q.messages, q.graph.edges.length])).toEqual([
      ["2024 Q4", [1, 0], 0],
      ["2025 Q1", [0, 1], 0],
      ["2025 Q2", [0, 0], 0],
      ["2025 Q3", [1, 1], 1],
    ]);
  });
});

describe("running jokes", () => {
  const days = (list: number[], who: string, text: string) =>
    list.map((d) => `2025-03-${String(d).padStart(2, "0")} 10:00 ${who}: ${text}`);
  const chat = (...lines: string[]) => chatOf(lines.sort().join("\n"));

  it("needs five different days", () => {
    expect(
      runningJokes(chat(...days([1, 2, 3, 4], "Ann", "blue kayak"), ...days([4, 4], "Bob", "blue kayak"))),
    ).toEqual([]);
    const [joke] = runningJokes(
      chat(...days([1, 2, 3, 4], "Ann", "blue kayak"), ...days([5], "Bob", "The blue kayak!")),
    );
    // 31-day minimum window: everything falls in the best 30 days of a 30-day span.
    expect(joke).toEqual({ phrase: "blue kayak", count: 5, days: 5, voices: 2, burst: 1 });
  });
  it("keeps the longer phrase when it covers most uses, and the shorter one otherwise", () => {
    expect(
      runningJokes(chat(...days([1, 2, 3, 4, 5], "Ann", "captain blue kayak"))).map((j) => j.phrase),
    ).toEqual(["captain blue kayak"]);
    const mostlyShort = [
      ...days([1, 2, 3, 4, 5], "Ann", "captain blue kayak"),
      ...days([6, 7, 8, 9, 10, 11], "Bob", "blue kayak"),
    ];
    expect(runningJokes(chat(...mostlyShort)).map((j) => j.phrase)).toEqual(["blue kayak"]);
  });
  it("lists a joke once, not its fragments", () => {
    const lines = [
      ...days([1, 2, 3, 4, 5, 6, 7], "Ann", "captain blue kayak"),
      ...days([8, 9, 10, 11, 12], "Bob", "hail captain"),
    ];
    expect(runningJokes(chat(...lines)).map((j) => j.phrase)).toEqual(["captain blue kayak"]);
  });
  it("allows stop-words inside a phrase but not at its ends", () => {
    expect(
      runningJokes(chat(...days([1, 2, 3, 4, 5], "Ann", "it is pineapple on pizza for me"))).map(
        (j) => j.phrase,
      ),
    ).toEqual(["pineapple on pizza"]);
  });
  it("never shows links, numbers, blocked words or parts of a hidden name", () => {
    for (const text of [
      "https://example.org/blue kayak1 5551234 99",
      "chemo appointment",
      "ask lea durand",
    ]) {
      const lines = script(days([1, 2, 3, 4, 5], "Ann", text).join("\n"));
      expect(
        runningJokes(
          applyChoices([...lines, ...script("2025-03-09 10:00 Léa Durand: hi")], {
            out: [],
            hidden: { "Léa Durand": "Member A" },
          }),
        ),
      ).toEqual([]);
    }
  });
  it("undoes stretched words", () => {
    const cases = {
      hahahaha: "haha",
      ahahah: "haha",
      mdrrrr: "mdr",
      ptdrrr: "ptdr",
      loool: "lol",
      lololol: "lol",
      jajaja: "jaja",
      noooo: "no",
      hello: null,
      papa: null,
    };
    for (const [word, form] of Object.entries(cases)) expect([word, unstretch(word)]).toEqual([word, form]);
    expect(stretches(chat(...days([1, 2], "Ann", "mdrrrr"), ...days([3], "Bob", "mdrrrrrrr")))).toEqual([
      { form: "mdr", count: 3, longest: "mdrrrrrrr", letters: 9, longestBy: 1, by: 0 },
    ]);
  });
  it("matches blocked words at word starts only", () => {
    expect([blockedWord("Dépression"), blockedWord("my doctors"), blockedWord("illustrated hotel")]).toEqual([
      "depression",
      "doctors",
      null,
    ]);
  });
});

describe("the group's choices", () => {
  it("someone who opted out leaves no trace: same report as if they had never written", () => {
    for (let seed = 0; seed < 60; seed++) {
      const messages = randomChat(seed);
      const name = NAMES[seed % 3] as string;
      if (new Set(messages.map((m) => m.author)).size < 3) continue;
      const report = buildReport(messages, { out: [name], hidden: {} });
      expect(report).toEqual(
        buildReport(
          messages.filter((m) => m.author !== name),
          { out: [], hidden: {} },
        ),
      );
    }
  });
  it("a hidden member is counted, and their name is nowhere in the report", async () => {
    const { messages } = await parseText(
      readFileSync(new URL("../public/samples/demo-chat.txt", import.meta.url), "utf8"),
    );
    const open = buildReport(messages, { out: [], hidden: {} });
    const report = buildReport(messages, { out: [], hidden: { Priya: "Member A" } });
    expect(JSON.stringify(open)).toContain("Priya");
    expect(JSON.stringify(report).toLowerCase()).not.toContain("priya");
    expect(report.messages).toBe(open.messages);
    expect(report.members.find((m) => m.name === "Member A")?.messages).toBe(
      open.members.find((m) => m.name === "Priya")?.messages,
    );
  });
  it("finds the jokes planted in the demo chat", async () => {
    const { messages } = await parseText(
      readFileSync(new URL("../public/samples/demo-chat.txt", import.meta.url), "utf8"),
    );
    const phrases = buildReport(messages, { out: [], hidden: {} }).jokes.map((j) => j.phrase);
    expect(phrases.slice(0, 3).sort()).toEqual([
      "captain blue kayak",
      "lasagna incident",
      "trumpet neighbour encore",
    ]);
  });
});
