import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import { edgeServer } from "./tools/edge.ts";

/** The same headers as the deployed site, so the browser tests run under them. */
const headers = Object.fromEntries(
  readFileSync(new URL("./public/_headers", import.meta.url), "utf8")
    .split("\n")
    .filter((line) => line.startsWith("  "))
    .map((line) => line.trim().split(/: (.*)/, 2) as [string, string]),
);

export default defineConfig({
  plugins: [edgeServer()],
  define: { __MOONSHOT__: JSON.stringify((process.env.MOONSHOT ?? "1") === "1") },
  build: { target: "es2022", assetsInlineLimit: 0, sourcemap: false },
  worker: { format: "es" },
  preview: { headers },
  test: { include: ["test/**/*.test.ts"], testTimeout: 60_000 },
});
