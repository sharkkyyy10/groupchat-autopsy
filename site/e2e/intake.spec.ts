import { once } from "node:events";
import { createWriteStream } from "node:fs";
import { rm } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const MB = 1024 * 1024;

test("the demo chat is read in the browser", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo chat" }).click();
  await expect(page.locator(".setup")).toContainText("4,000 messages from 6 people");
});

test("a file that is not a chat gets a clear explanation", async ({ page }) => {
  await page.goto("/");
  await page.locator("#export-file").setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("shopping list\nmilk\n"),
  });
  await expect(page.getByRole("region", { name: "Drop your chat export" }).getByRole("status")).toContainText(
    "doesn't look like a WhatsApp or Telegram export",
  );
});

/** Writes a WhatsApp export of at least `bytes` bytes and returns how many messages it holds. */
async function writeChat(path: string, bytes: number): Promise<number> {
  const out = createWriteStream(path);
  const names = ["Ada", "Bo", "Chi", "Dee", "Eli"];
  const two = (n: number) => String(n).padStart(2, "0");
  let written = 0;
  let count = 0;
  while (written < bytes) {
    let block = "";
    for (let i = 0; i < 20_000; i++, count++) {
      const d = new Date(Date.UTC(2020, 0, 1) + count * 60_000);
      block += `[${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}, ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:00] ${names[(count * 7) % 5]}: message number ${count} about the plans for the weekend and what everyone should bring along\n`;
    }
    written += block.length;
    if (!out.write(block)) await once(out, "drain");
  }
  out.end();
  await once(out, "finish");
  return count;
}

test("a 200 MB export is read by the worker while the page stays responsive", async ({ page }, info) => {
  test.setTimeout(120_000);
  const path = info.outputPath("large.txt");
  const count = await writeChat(path, 196 * MB);
  await page.goto("/");
  await page.locator("#export-file").setInputFiles(path);
  await expect(page.locator("progress")).toBeVisible();
  // The main thread answers at once while the worker is busy.
  const lag = await page.evaluate(async () => {
    const start = performance.now();
    await new Promise((r) => setTimeout(r, 0));
    return performance.now() - start;
  });
  expect(lag).toBeLessThan(500);
  await expect(page.locator(".setup")).toContainText(`${count.toLocaleString("en")} messages from 5 people`, {
    timeout: 45_000,
  });
  await rm(path);
});

test("an export above 200 MB is refused before it is read", async ({ page }, info) => {
  const path = info.outputPath("too-large.txt");
  await writeChat(path, 201 * MB);
  await page.goto("/");
  await page.locator("#export-file").setInputFiles(path);
  await expect(page.getByRole("region", { name: "Drop your chat export" }).getByRole("status")).toContainText(
    "larger than 200 MB",
  );
  await rm(path);
});
