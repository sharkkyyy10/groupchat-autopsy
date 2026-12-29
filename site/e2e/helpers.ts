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
  await page.getByRole("button", { name: "Send my answer" }).click();
  await expect(page.getByRole("heading", { name: "Your answer is in" })).toBeVisible();
  await context.close();
}
