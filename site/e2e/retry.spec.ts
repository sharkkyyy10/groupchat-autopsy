import { expect, type Page, test } from "@playwright/test";

const KEY = "groupchat-autopsy:reloads";
/** What a browser reports for a script that didn't load. */
const fail = (page: Page, times: number) =>
  page.evaluate((n) => {
    for (let i = 0; i < n; i++) {
      const script = document.createElement("script");
      document.head.append(script);
      script.dispatchEvent(new Event("error"));
    }
  }, times);

test("several scripts missing on one page count as one attempt", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1").first()).toBeVisible();
  await fail(page, 3);
  expect(await page.evaluate((key) => sessionStorage.getItem(key), KEY)).toBe("1");
});

test("a missing script never cancels a departure", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1").first()).toBeVisible();
  // The next page takes longer to arrive than the first retry would wait.
  await page.route("**/next", async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.fulfill({ contentType: "text/html", body: "<!doctype html><title>next</title>" });
  });
  await page.evaluate(() => {
    setTimeout(() => location.assign("/next"), 200);
  });
  // Fails just before the visitor leaves.
  await fail(page, 1);
  await expect(page).toHaveTitle("next", { timeout: 8000 });
});
