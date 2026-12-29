import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, it } from "vitest";

const hook = fileURLToPath(new URL("../../scripts/hooks/pre-commit", import.meta.url));
// Git sets these for hooks; the throwaway repository must not inherit them.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
let dir = "";
const run = (cmd: string, ...args: string[]) => spawnSync(cmd, args, { cwd: dir, env, encoding: "utf8" });

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "hook-"));
  run("git", "init", "-q");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function attempt(name: string, text: string): number | null {
  writeFileSync(join(dir, name), text);
  run("git", "add", "-f", name);
  return run("bash", hook).status;
}
const bulk = Array.from({ length: 200_000 }, (_, i) => i).join("\n");

it("lets an ordinary change through", () => {
  expect(attempt("notes.txt", "hello\n")).toBe(0);
});

it("finds a token at the top of a very large change", () => {
  expect(attempt("big.txt", `ghp_${"a".repeat(36)}\n${bulk}`)).toBe(1);
});

it("finds a locally blocked term at the top of a very large change", () => {
  mkdirSync(join(dir, ".git/info"), { recursive: true });
  writeFileSync(join(dir, ".git/info/blocked-terms"), "forbidden phrase\n");
  expect(attempt("big.txt", `a Forbidden Phrase\n${bulk}`)).toBe(1);
});

it("refuses .env files", () => {
  expect(attempt(".env", "A=1\n")).toBe(1);
});
