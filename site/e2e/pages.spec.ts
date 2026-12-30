import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { answer, openRoom } from "./helpers.ts";

async function accessible(page: Page, where: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => [where, v.id, v.nodes[0]?.html])).toEqual([]);
}
const narrow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test("every step of the flow is accessible and fits a 360 px screen", async ({ page, browser }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await expect(page.locator(".solar")).toBeVisible();
  await accessible(page, "home");
  expect(await narrow(page)).toBe(true);
  await page.getByRole("button", { name: "Try the demo chat" }).click();
  await expect(page.locator(".setup")).toBeVisible();
  await accessible(page, "setup");
  const link = await openRoom(page, 2);
  await accessible(page, "locked");
  expect(await narrow(page)).toBe(true);
  const guest = await (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage();
  await guest.goto(link);
  await accessible(guest, "join");
  expect(await narrow(guest)).toBe(true);
  await answer(browser, link, "Sam", "Yes, count me in");
  await page.getByRole("button", { name: "Check for answers" }).click();
  await expect(page.locator(".cards canvas")).toHaveCount(10);
  await accessible(page, "report");
  expect(await narrow(page)).toBe(true);
  await page.goto("/privacy");
  await accessible(page, "privacy");
  expect(await narrow(page)).toBe(true);
});

test("the site speaks French to French browsers, and the choice is remembered", async ({ browser }) => {
  const page = await (await browser.newContext({ locale: "fr-FR" })).newPage();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "La forme de votre groupe, jamais ses messages.",
  );
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "The shape of your group, never its messages.",
  );
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("the whole flow works from the keyboard", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.getByRole("button", { name: "Try the demo chat" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Now the group decides" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Which one is you?")).toBeFocused();
  await page.keyboard.type("Maya");
  await page.getByRole("button", { name: "Create the invite link" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Locked until the group agrees" })).toBeVisible();
});

test("the privacy page says what is stored", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What is stored, and what never is");
  await expect(page.locator("main")).toContainText("SHA-256");
});
