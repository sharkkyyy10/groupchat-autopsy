import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { answer, openRoom } from "./helpers.ts";

const demo = readFileSync("public/samples/demo-chat.txt", "utf8").trimEnd();
const file = (text: string) => ({ name: "_chat.txt", mimeType: "text/plain", buffer: Buffer.from(text) });
const seriousProblems = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );

/** Answers as `name` and returns the message the site asks them to post. */
async function answerAndSeal(browser: Browser, link: string, name: string, choice: string): Promise<string> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(link);
  await page.getByLabel("Who are you in this chat?").selectOption(name);
  await page.getByLabel(choice).check();
  await page.getByLabel("Your own export of this chat").setInputFiles(file(demo));
  await expect(page.locator(".finding-note")).toContainText("matches yours");
  await page.getByRole("button", { name: "Send my answer" }).click();
  await expect(page.getByRole("heading", { name: "One more step: say it in the chat" })).toBeVisible();
  expect(await seriousProblems(page)).toEqual([]);
  const text = await page.getByLabel("Message for the group").inputValue();
  await page.context().close();
  return text;
}

test("in a strict room an impostor's yes counts for nothing until the real person says it in the chat", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo chat" }).click();
  await page.getByLabel("Which one is you?").selectOption("Maya");
  await page.getByLabel("How many people must say yes?").fill("2");
  await page.getByLabel("Only count a yes that was also said in the chat").check();
  await page.getByRole("button", { name: "Create the invite link" }).click();
  const link = await page.getByLabel("Invite link").inputValue();

  // Tom has the chat too, and answers as Sam. The site can't tell. The chat can: Tom's account posted it.
  const code = await answerAndSeal(browser, link, "Sam", "Yes, count me in");
  await page.getByRole("button", { name: "Check for answers" }).click();
  await expect(page.locator(".seals")).toContainText("Sam answered, but not in the chat");
  await expect(page.locator(".count")).toHaveText("1 of 2 people have said yes");
  const newer = page.getByLabel("A newer export of the same chat");
  await newer.setInputFiles(file(`${demo}\n[01/10/2026, 09:00:00] Tom: ${code}`));
  await expect(page.locator(".seal-check .status")).toHaveText("0 people said it in the chat.");
  await expect(page.locator(".count")).toHaveText("1 of 2 people have said yes");
  expect(await seriousProblems(page)).toEqual([]);

  await newer.setInputFiles(file("01/02/2025, 10:00 - Zed: something else\n".repeat(30)));
  await expect(page.locator(".seal-check .status")).toContainText("This is a different chat");

  await newer.setInputFiles(file(`${demo}\n[01/10/2026, 09:05:00] Sam: ${code}`));
  await expect(page.locator(".report")).toBeVisible();
  await expect(page.locator(".seals")).toContainText("Sam said it in the chat (Oct 1, 2026, 09:05)");
  await expect(page.locator(".report")).toContainText("Sam");
  // Nobody else has answered, so nothing personal is said about them.
  await expect(page.locator(".finding", { hasText: "Member A" })).toContainText("Not described");
});

test("a member is warned when the uploader's file puts words in their mouth", async ({ page, browser }) => {
  await page.goto("/");
  await page
    .locator("#export-file")
    .setInputFiles(
      file(
        `${demo}\n[30/09/2026, 23:58:00] Sam: I never liked this group\n[30/09/2026, 23:59:00] Sam: I owe Maya 500 euros`,
      ),
    );
  await page.getByLabel("Which one is you?").selectOption("Maya");
  await page.getByRole("button", { name: "Create the invite link" }).click();
  const link = await page.getByLabel("Invite link").inputValue();

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(link);
  await guest.getByLabel("Your own export of this chat").setInputFiles(file(demo));
  await guest.getByLabel("Who are you in this chat?").selectOption("Sam");
  await expect(guest.locator(".finding-note")).toContainText(
    "has 2 messages under your name that yours doesn't have",
  );
  expect(await seriousProblems(guest)).toEqual([]);
  // Nothing was changed under Priya's name.
  await guest.getByLabel("Who are you in this chat?").selectOption("Priya");
  await expect(guest.locator(".finding-note")).toContainText("matches yours");
});

test("the page is served with headers that forbid framing", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["strict-transport-security"]).toContain("max-age=");
});

test("answers in an ordinary room still open the report without a code", async ({ page, browser }) => {
  const link = await openRoom(page, 2);
  await answer(browser, link, "Sam", "Yes, count me in");
  await page.getByRole("button", { name: "Check for answers" }).click();
  await expect(page.locator(".report")).toBeVisible();
});
