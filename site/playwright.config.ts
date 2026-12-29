import { defineConfig, devices } from "@playwright/test";

// E2E_PORT avoids testing another project's server when something else already listens on 4321.
const port = Number(process.env.E2E_PORT ?? 4321);
const preview = port === 4321 ? "npm run preview" : `npx vite preview --port ${port} --strictPort`;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${port}` },
  webServer: {
    command: `npm run build && ${preview}`,
    port,
    reuseExistingServer: !process.env.CI && port === 4321,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
