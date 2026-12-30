import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PHRASES } from "../src/stats/phrases.ts";
import { en } from "../src/strings/en.ts";
import { fr } from "../src/strings/fr.ts";

/** Every string in a dictionary with its path; functions are called with placeholder values. */
function flatten(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (typeof value === "function") return [[path, String(value("7", "8", "9", "10"))]];
  return Object.entries(value as object).flatMap(([k, v]) => flatten(v, `${path}.${k}`));
}
const english = flatten(en);
const french = new Map(flatten(fr));

describe("interface strings", () => {
  it("exist in both languages", () => {
    expect([...french.keys()].sort()).toEqual(english.map(([k]) => k).sort());
    for (const [path, text] of [...english, ...french])
      expect([path, text.trim().length > 0]).toEqual([path, true]);
  });
  it("are translated", () => {
    const same = english
      .filter(([k, v]) => v.length > 12 && !/^https:/.test(v) && french.get(k) === v)
      .map(([k]) => k);
    // The titles of papers stay in their language.
    expect(same).toEqual(
      [".prior.items.0.1", ".prior.items.4.1", ".prior.items.8.1"].filter(
        (k) => (french.get(k) as string).length > 12,
      ),
    );
  });
});

it("nothing on the site or in the README claims to be the first of its kind", () => {
  const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const texts = [
    readme,
    html,
    ...english.map(([, v]) => v),
    ...Object.values(PHRASES).flatMap((l) => l.map((p) => p[0])),
  ];
  for (const text of texts) expect(text).not.toMatch(/\bfirst\b/i);
});
