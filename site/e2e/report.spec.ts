import { readFile } from "node:fs/promises";
import { expect, type Locator, test } from "@playwright/test";
import { answer, openRoom } from "./helpers.ts";

/** Number of different colours on a canvas; a blank one has a single colour. */
const colours = (canvas: Locator) =>
  canvas.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const { data } = (c.getContext("2d") as CanvasRenderingContext2D).getImageData(0, 0, c.width, c.height);
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 4 * 97)
      seen.add(((data[i] as number) << 16) | ((data[i + 1] as number) << 8) | (data[i + 2] as number));
    return seen.size;
  });

test("the demo solar system answers to the scrubber, the member buttons and pause", async ({ page }) => {
  await page.goto("/");
  const figure = page.locator(".solar");
  const detail = figure.locator(".detail");
  await expect(detail).toHaveText("Whole chat: 4,000 messages");
  await figure.getByLabel("Moment in time").fill("0");
  await expect(detail).toContainText("2024 Q4");
  await figure.getByRole("button", { name: "Priya" }).click();
  await expect(detail).toContainText("Priya, 2024 Q4");
  const pause = figure.getByRole("button", { name: "Pause the orbits" });
  await pause.click();
  await expect(pause).toHaveAttribute("aria-pressed", "true");
  const frame = () => figure.locator("canvas").evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  const still = await frame();
  await page.waitForTimeout(300);
  expect(await frame()).toBe(still);
  await pause.click();
  await page.waitForTimeout(300);
  expect(await frame()).not.toBe(still);
});

test("with reduced motion the planets stand still, and the scrubber still works", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const canvas = page.locator(".solar canvas");
  await canvas.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const frame = () => canvas.evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  const still = await frame();
  await page.waitForTimeout(300);
  expect(await frame()).toBe(still);
  await page.getByLabel("Moment in time").fill("0");
  expect(await frame()).not.toBe(still);
});

test("cards render and save as full-size PNG files", async ({ page, browser }) => {
  const link = await openRoom(page, 2);
  await answer(browser, link, "Sam", "Yes, count me in");
  await page.getByRole("button", { name: "Check for answers" }).click();
  const cards = page.locator(".cards canvas");
  // Tom would be the ghost, but he never answered, so he gets no card.
  await expect(cards).toHaveCount(10);
  for (const card of await cards.all()) expect(await card.getAttribute("aria-label")).not.toContain("Ghost");
  await page.waitForTimeout(500);
  for (const card of await cards.all()) expect(await colours(card)).toBeGreaterThan(5);
  expect(await colours(page.locator(".solar canvas"))).toBeGreaterThan(5);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Save as PNG: The Spark" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("groupchat-autopsy-spark.png");
  const png = await readFile(await download.path());
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
  expect(png.length).toBeGreaterThan(20_000);
});
