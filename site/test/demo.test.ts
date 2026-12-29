import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { buildDemo } from "../../scripts/make-demo.mjs";

it("the committed demo chat is what scripts/make-demo.mjs writes", () => {
  const committed = readFileSync(new URL("../public/samples/demo-chat.txt", import.meta.url), "utf8");
  expect(buildDemo()).toBe(committed);
  expect(committed.trimEnd().split("\n")).toHaveLength(4002);
});
