import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("loads without console errors or failed requests, and has the right title", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("requestfailed", (r) => problems.push(`failed: ${r.url()}`));
  page.on("response", (r) => r.status() >= 400 && problems.push(`${r.status()}: ${r.url()}`));
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page).toHaveTitle(/^Groupchat Autopsy/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(problems).toEqual([]);
});

test("has no serious accessibility problems", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});

test("turns animation off when the visitor prefers reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
});

test("refuses to run inside a frame", async ({ page }) => {
  await page.route("**/framed", (route) =>
    route.fulfill({ contentType: "text/html", body: '<iframe src="/" title="framed"></iframe>' }),
  );
  await page.route("**/", async (route) => {
    const reply = await route.fetch();
    const { "content-security-policy": _, "x-frame-options": __, ...headers } = reply.headers();
    await route.fulfill({ response: reply, headers });
  });
  await page.goto("/framed");
  await page.waitForTimeout(500);
  await expect(page.frameLocator("iframe").locator("#app")).toHaveCount(0);
});
