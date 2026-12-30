import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const readme = read("README.md");
const results = (name: string) => JSON.parse(read(`results/${name}.json`));
const percent = (share: number) => `${Number((share * 100).toFixed(1))}%`;
const count = (n: number) => n.toLocaleString("en-US");

test("the README quotes the committed results", () => {
  const { sameChat, differentChats } = results("proof");
  expect(readme).toContain(
    `| ${sameChat.pairs} | ${sameChat.lowest} at worst, ${sameChat.mean} on average |`,
  );
  expect(readme).toContain(`| ${count(differentChats.pairs)} | ${differentChats.highest} at most |`);

  const { fadingFast, fadingSlowly, stable } = results("drift");
  expect(readme).toContain(`35% less likely every quarter | ${percent(fadingFast.listed)} |`);
  expect(readme).toContain(`20% less likely every quarter | ${percent(fadingSlowly.listed)} |`);
  expect(readme).toContain(`(false alarms) | ${percent(stable.listed)} |`);

  const { sameHistory, memberLostOnePercent: lost } = results("witness").chats;
  const all = { matches: 0, exactCount: 60, tooDifferent: 0 };
  for (const rows of [sameHistory, lost]) for (const n of [1, 5, 20]) expect(rows[n]).toEqual(all);
  for (const rows of [sameHistory, lost]) expect(rows[100].tooDifferent).toBe(60);
  expect(readme).toContain(
    `| None | ${sameHistory[0].matches} match | ${lost[0].matches} match, ${lost[0].exactCount} warned about their own lost messages |`,
  );

  const { megabytes, messages, seconds, peakMemoryMegabytes } = results("speed");
  expect(readme).toContain(
    `${megabytes} MB and ${count(messages)} messages took ${seconds.read} s to read, ${seconds.sign} s to sign, ${seconds.sketch} s to sketch and ${seconds.report} s to analyse, with a memory peak of ${count(peakMemoryMegabytes)} MB`,
  );
});
