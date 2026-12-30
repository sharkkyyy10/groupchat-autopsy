import { describe, expect, it } from "vitest";
import type { Choice } from "../src/consent/client.ts";
import { memberHash } from "../src/consent/hash.ts";
import { choicesFrom, inviteLink, readInvite, type Ticket } from "../src/consent/room.ts";
import {
  answers,
  countYes,
  findSeals,
  mergeSeals,
  sealBook,
  sealCode,
  sealMessage,
} from "../src/consent/seal.ts";
import { parseText } from "../src/parse/detect.ts";
import { pickInsights } from "../src/stats/insights.ts";
import { buildReport } from "../src/stats/report.ts";
import { assignRoles } from "../src/stats/roles.ts";
import { randomChat, script } from "./helpers.ts";

const names = ["Ann", "Bo", "Cy", "Dee"];
const ticket: Ticket = {
  id: "abcdEFGH0123-_xy",
  adminKey: "k",
  salt: "AAECAwQFBgcICQoLDA0ODw",
  names,
  me: "Ann",
  leftOut: [],
  expiresAt: 0,
};
const code = async (name: string, choice: Choice, id = ticket.id) =>
  sealCode(ticket.salt, id, await memberHash(ticket.salt, name), choice);
const sent = (list: Record<string, Choice>) =>
  Promise.all(
    Object.entries(list).map(async ([n, choice]) => ({
      memberHash: await memberHash(ticket.salt, n),
      choice,
    })),
  );
const said = async (lines: string[]) => findSeals(script(lines.join("\n")), await sealBook(ticket));

describe("seals in the chat", () => {
  it("count when the owner posts them, in any case and with words around them", async () => {
    const found = await said([
      `2026-01-06 10:00 Bo: ${sealMessage(await code("Bo", "in"))}`,
      `2026-01-06 10:01 Cy: here: ${sealMessage((await code("Cy", "out")).toLowerCase())} :)`,
    ]);
    expect(found.map(({ name, choice }) => [name, choice])).toEqual([
      ["Bo", "in"],
      ["Cy", "out"],
    ]);
  });
  it("mean nothing from anyone else, from another room, or in a list", async () => {
    const book = await sealBook(ticket);
    expect(book.size).toBe(12);
    expect(
      await said([
        `2026-01-06 10:00 Cy: ${sealMessage(await code("Bo", "in"))}`,
        `2026-01-06 10:01 Bo: ${sealMessage(await code("Bo", "in", "zzzzEFGH0123-_xy"))}`,
        `2026-01-06 10:02 Bo: ${sealMessage([...book.keys()].join(" "))}`,
        "2026-01-06 10:03 Bo: Groupchat Autopsy looks fun",
      ]),
    ).toEqual([]);
  });
  it("can be replaced by a later one", async () => {
    const found = await said([
      `2026-01-06 10:00 Bo: ${sealMessage(await code("Bo", "in"))}`,
      `2026-01-07 10:00 Bo: ${sealMessage(await code("Bo", "out"))}`,
    ]);
    expect(found).toEqual([{ name: "Bo", choice: "out", t: Date.UTC(2026, 0, 7, 10) }]);
  });
  it("are remembered when a shorter export no longer has them", () => {
    const no = { name: "Bo", choice: "out" as Choice, t: 5 };
    const yes = { name: "Bo", choice: "in" as Choice, t: 3 };
    const cy = { name: "Cy", choice: "in" as Choice, t: 4 };
    expect(mergeSeals([no], [])).toEqual([no]);
    expect(mergeSeals([no], [yes, cy])).toEqual([no, cy]);
    expect(mergeSeals([yes], [no])).toEqual([no]);
  });
  it("cannot be forged by typing a line break into an iPhone export", async () => {
    const line = (time: string, text: string) => `[06/01/2026, ${time}] ${text}`;
    const seal = sealMessage(await code("Bo", "in"));
    const real = Array.from({ length: 12 }, (_, i) => line(`10:${10 + i}:00`, `Cy: note ${i}`));
    const text = [...real, `${line("11:00:00", "Cy: look")}\n${line("11:01:00", `Bo: ${seal}`)}\nmore`].join(
      "\r\n",
    );
    const { messages } = await parseText(`${text}\r\n${line("12:00:00", "Ann: ok")}\r\n`);
    expect(findSeals(messages, await sealBook(ticket))).toEqual([]);
    expect(messages.map((m) => m.author)).toEqual([...real.map(() => "Cy"), "Cy", "Ann"]);
    expect(messages[12]?.text).toBe(`look\n${line("11:01:00", `Bo: ${seal}`)}\nmore`);
    // Two files with different line ends, glued together, must still be read whole.
    const mixed = `${real.join("\r\n")}\r\n${real.join("\n")}\n`;
    expect((await parseText(mixed)).messages).toHaveLength(24);
  });
  it("survive a real export", async () => {
    const text = `[06/01/2026, 10:00:00] Bo: \u200e${sealMessage(await code("Bo", "anon"))}\n[13/01/2026, 10:00:00] Cy: ok`;
    expect(findSeals((await parseText(text)).messages, await sealBook(ticket))).toHaveLength(1);
  });
});

describe("combined answers", () => {
  const seals = [{ name: "Bo", choice: "out" as Choice, t: 0 }];
  it("let the more private answer win, so an impostor exposes nobody who has spoken", async () => {
    const all = await answers({ ...ticket, seals }, await sent({ Bo: "in", Cy: "in" }));
    expect(all.get("Bo")).toEqual({ choice: "out", sealed: true });
    expect(all.get("Cy")).toEqual({ choice: "in", sealed: false });
    // And a later no on the site beats an earlier yes in the chat.
    const yes = [{ name: "Bo", choice: "in" as Choice, t: 0 }];
    expect((await answers({ ...ticket, seals: yes }, await sent({ Bo: "out" }))).get("Bo")).toEqual({
      choice: "out",
      sealed: false,
    });
  });
  it("in a strict room count a yes only when sealed, and a no always", async () => {
    const strict = { ...ticket, strict: true, seals: [{ name: "Bo", choice: "anon" as Choice, t: 0 }] };
    const all = await answers(strict, await sent({ Ann: "in", Bo: "in", Cy: "in", Dee: "out" }));
    expect([...all].map(([, a]) => a.choice)).toEqual(["in", "anon", null, "out"]);
    expect(countYes(all)).toBe(2);
    expect(countYes(await answers(ticket, await sent({ Ann: "in", Bo: "in", Cy: "in", Dee: "out" })))).toBe(
      3,
    );
  });
  it("travel with the invite link", () => {
    const { id, salt } = ticket;
    const link = inviteLink("https://x.test", { id, salt, names, strict: true });
    expect(readInvite(new URL(link).hash)).toEqual({ id, salt, names, strict: true });
  });
});

describe("silence", () => {
  const alias = (l: string) => `Member ${l}`;
  it("shields those who never answered, and a hidden member with nobody to hide among", async () => {
    const two = await choicesFrom(ticket, await sent({ Ann: "in", Bo: "anon", Cy: "in" }), names, alias);
    expect(two.shielded).toEqual(["Dee"]);
    const lone = await choicesFrom(
      ticket,
      await sent({ Ann: "in", Bo: "anon", Cy: "in", Dee: "in" }),
      names,
      alias,
    );
    expect(lone.shielded).toEqual(["Bo"]);
    const pair = await choicesFrom(
      ticket,
      await sent({ Ann: "in", Bo: "anon", Cy: "in", Dee: "anon" }),
      names,
      alias,
    );
    expect(pair.shielded).toBeUndefined();
  });
  it("gives shielded members no role and no description, in any chat", () => {
    for (let seed = 0; seed < 120; seed++) {
      const chat = randomChat(seed);
      const authors = [...new Set(chat.map((m) => m.author))];
      const quiet = authors.filter((_, i) => i % 2 === 0);
      const hidden = Object.fromEntries(quiet.map((n, i) => [n, `Member ${i}`]));
      const report = buildReport(chat, { out: [], hidden, shielded: quiet });
      const spoken = [...assignRoles(report), ...pickInsights(report)].map((x) => report.members[x.who]);
      expect(spoken.filter((m) => m?.shielded)).toEqual([]);
      expect(report.members.filter((m) => m.shielded)).toHaveLength(quiet.length);
    }
  });
});
