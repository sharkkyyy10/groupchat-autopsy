import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { answer, openRoom } from "./helpers.ts";

test("the drift radar shows the uploader's own fading bond, and nobody who is hidden", async ({
  page,
  browser,
}) => {
  const link = await openRoom(page, 2);
  await answer(browser, link, "Sam", "Yes, count me in");
  await page.getByRole("button", { name: "Check for answers" }).click();
  await expect(page.locator(".report")).toBeVisible();
  // Maya and Léo drift apart in the demo chat, but Léo has not agreed to be named.
  await expect(page.locator(".reunion")).toHaveCount(0);

  await answer(browser, link, "Léo", "Yes, count me in");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const card = page.locator(".reunion article");
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("You and Léo used to answer each other within about 2 min.");
  await expect(card).toContainText("Nothing is sent for you.");
  const nudge = card.getByLabel("A nudge, if you feel like it");
  await nudge.fill("Lake on Sunday?");
  await expect(nudge).toHaveValue("Lake on Sunday?");
  await expect(page.locator(".solar figcaption")).toContainText("a bond of yours that is fading");
  // It stays out of everything that can be shared.
  for (const c of await page.locator(".cards canvas").all())
    expect(await c.getAttribute("aria-label")).not.toMatch(/fading|used to answer/);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});
