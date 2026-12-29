import { defineConfig } from "vitest/config";
import { edgeServer } from "./tools/edge.ts";

// `frame-ancestors` only works as a real header: inside a <meta> policy browsers ignore it and log an error.
const FRAME_HEADERS = { "Content-Security-Policy": "frame-ancestors 'none'", "X-Frame-Options": "DENY" };

export default defineConfig({
  plugins: [edgeServer()],
  define: { __MOONSHOT__: JSON.stringify((process.env.MOONSHOT ?? "1") === "1") },
  build: { target: "es2022", assetsInlineLimit: 0, sourcemap: false },
  worker: { format: "es" },
  preview: { headers: FRAME_HEADERS },
  test: { include: ["test/**/*.test.ts"], testTimeout: 60_000 },
});
