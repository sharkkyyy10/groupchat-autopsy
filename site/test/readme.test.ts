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

  const { megabytes, messages, seconds, peakMemoryMegabytes } = results("speed");
  expect(readme).toContain(
    `${megabytes} MB and ${count(messages)} messages took ${seconds.read} s to read, ${seconds.sign} s to sign and ${seconds.report} s to analyse, with a memory peak of ${count(peakMemoryMegabytes)} MB`,
  );
});
