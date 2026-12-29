import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { files, render } from "../tools/results.ts";

it.each(Object.entries(files))(
  "results/%s is what the code measures today (npm run results)",
  async (name, compute) => {
    expect(render(await compute())).toBe(
      readFileSync(new URL(`../../results/${name}`, import.meta.url), "utf8"),
    );
  },
);
