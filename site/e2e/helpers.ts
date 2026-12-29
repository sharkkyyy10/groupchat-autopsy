import { readFileSync } from "node:fs";
import { type Browser, expect, type Page } from "@playwright/test";

/** Loads the demo chat, opens a room as Maya and returns the invite link. */
export async function openRoom(page: Page, threshold = 3): Promise<string> {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo chat" }).click();
  await page.getByLabel("Which one is you?").selectOption("Maya");
  await page.getByLabel("How many people must say yes?").fill(String(threshold));
  await page.getByRole("button", { name: "Create the invite link" }).click();
  await expect(page.getByRole("heading", { name: "Locked until the group agrees" })).toBeVisible();
  return page.getByLabel("Invite link").inputValue();
}

/** Answers an invite in a browser of its own, as another member would. */
export async function answer(browser: Browser, link: string, name: string, choice: string): Promise<void> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(link);
  await page.getByLabel("Who are you in this chat?").selectOption(name);
  await page.getByLabel(choice).check();
  await openOwnExport(page);
  await page.getByRole("button", { name: "Send my answer" }).click();
  await expect(page.getByRole("heading", { name: "Your answer is in" })).toBeVisible();
  await context.close();
}

/** Opens a member's own export on the join page: the demo chat, without the messages this member deleted. */
export async function openOwnExport(page: Page): Promise<void> {
  const lines = readFileSync("public/samples/demo-chat.txt", "utf8").split("\n");
  const own = lines.filter((_, i) => i % 11 !== 3).join("\n");
  await page
    .getByLabel("Your own export of this chat")
    .setInputFiles({ name: "_chat.txt", mimeType: "text/plain", buffer: Buffer.from(own) });
  await expect(page.locator(".proof")).toContainText("messages read on this device");
}
