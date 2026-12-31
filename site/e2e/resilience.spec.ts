import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { answer, openRoom } from "./helpers.ts";

// One address may open 20 rooms a day, and the other files use most of those. So this one has an address of its own.
test.use({ extraHTTPHeaders: { "cf-connecting-ip": "192.0.2.7" } });

const text = (content: string) => ({
  name: "_chat.txt",
  mimeType: "text/plain",
  buffer: Buffer.from(content),
});
const other = text(
  Array.from(
    { length: 200 },
    (_, i) => `01/02/2025, 10:00 - ${["Zed", "Yan", "Xiu"][i % 3]}: an unrelated remark number ${i}`,
  ).join("\n"),
);
const setup = (page: Page) => page.locator(".setup");

test("another chat opened in the same tab never ends up in the room's report", async ({ page, browser }) => {
  const link = await openRoom(page, 2);
  await page.goBack();
  await page.locator("#export-file").setInputFiles(other);
  await expect(setup(page)).toContainText("200 messages from 3 people");
  await page.goForward();
  await answer(browser, link, "Sam", "Yes, count me in");
  await page.getByRole("button", { name: "Check for answers" }).click();
  await expect(page.locator(".report")).toBeVisible();
  await expect(page.locator(".finding", { hasText: "Sam" })).toBeVisible();
  await expect(page.locator(".report")).not.toContainText("Zed");
});

test("a chat with the same names is not accepted in place of the room's own", async ({ page, browser }) => {
  const link = await openRoom(page, 2);
  await answer(browser, link, "Sam", "Yes, count me in");
  // As after closing the tab: the ticket is still there, the key is not.
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  const file = page.locator("#export-file");
  await expect(page.getByRole("button", { name: "Choose a file" })).toBeVisible();
  const { names } = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("groupchat-autopsy:room") ?? ""),
  );
  await file.setInputFiles(
    text(
      Array.from(
        { length: 300 },
        (_, i) => `01/02/2025, 10:00 - ${names[i % names.length]}: an unrelated remark number ${i}`,
      ).join("\n"),
    ),
  );
  await expect(page.getByRole("alert")).toContainText("This is a different chat");
  await file.setInputFiles(text(readFileSync("public/samples/demo-chat.txt", "utf8")));
  await expect(page.locator(".report")).toBeVisible();
});

test("links within the page keep the form that is being filled in", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo chat" }).click();
  await page.getByLabel("Which one is you?").selectOption("Maya");
  await page.getByRole("link", { name: "How it works" }).click();
  await expect(page).toHaveURL(/#how$/);
  await expect(page.getByLabel("Which one is you?")).toHaveValue(/\d/);
});

test("the skip link leaves an invite intact", async ({ page }) => {
  const link = await openRoom(page);
  await page.goto("/privacy");
  await page.goto(link);
  await page.getByLabel("Who are you in this chat?").selectOption("Sam");
  await page.locator(".skip").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
  await expect(page.getByLabel("Who are you in this chat?")).toHaveValue(/\d/);
  expect(page.url()).toBe(link);
});

test("a room opens in a browser that blocks storage", async ({ page, browser }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("blocked", "SecurityError");
    };
  });
  const link = await openRoom(page, 2);
  await answer(browser, link, "Sam", "Yes, count me in");
  await page.getByRole("button", { name: "Check for answers" }).click();
  await expect(page.locator(".report")).toBeVisible();
});

test("a new room replaces the open one, and says so in advance", async ({ page }) => {
  const old = await openRoom(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo chat" }).click();
  await expect(setup(page)).toContainText("Creating a new room deletes the one you have open");
  const link = await openRoom(page);
  expect(link).not.toBe(old);
  const id = (url: string) => /#r=([^&]+)/.exec(url)?.[1];
  expect((await page.request.get(`/api/rooms/${id(old)}`)).status()).toBe(404);
  expect((await page.request.get(`/api/rooms/${id(link)}`)).status()).toBe(200);
});

test("someone left out by hand no longer counts as a yes, before and after the report opens", async ({
  page,
  browser,
}) => {
  const link = await openRoom(page, 2);
  const box = page.getByRole("checkbox", { name: "Sam" });
  await box.check();
  await answer(browser, link, "Sam", "Yes, count me in");
  await page.getByRole("button", { name: "Check for answers" }).click();
  await expect(page.locator(".seals")).toContainText("Sam");
  await expect(page.locator(".count")).toHaveText("1 of 2 people have said yes");
  await box.uncheck();
  await expect(page.locator(".report")).toBeVisible();
  // The choice can still be changed when the report is open, and then locks it again.
  await page.getByText("Someone told you no in another way?").click();
  await box.check();
  await expect(page.locator(".report")).toHaveCount(0);
  await expect(page.locator(".count")).toHaveText("1 of 2 people have said yes");
  await expect(box).toBeFocused();
});

test("a demo that can't be fetched is explained", async ({ page }) => {
  await page.route("**/samples/demo-chat.txt", (route) => route.fulfill({ status: 503, body: "busy" }));
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo chat" }).click();
  await expect(page.locator(".intake .error")).toContainText("connection");
});

test("a new answer does not interrupt someone who is typing or tabbing on the locked page", async ({
  page,
  browser,
}) => {
  const link = await openRoom(page, 3);
  const box = page.getByRole("checkbox", { name: "Tom" });
  await box.focus();
  await answer(browser, link, "Sam", "Yes, count me in");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator(".count")).toHaveText("2 of 3 people have said yes");
  await expect(box).toBeFocused();
});

test("an open report is not drawn again when the connection drops and comes back", async ({
  page,
  browser,
}) => {
  const link = await openRoom(page, 2);
  await answer(browser, link, "Sam", "Yes, count me in");
  await page.getByRole("button", { name: "Check for answers" }).click();
  await expect(page.locator(".report")).toBeVisible();
  await page.locator(".report").evaluate((el) => el.setAttribute("data-same", "yes"));
  const look = () => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.route("**/api/rooms/*", (route) => route.abort());
  await look();
  await expect(page.locator(".page > .status")).toContainText("can't be reached");
  await page.unroute("**/api/rooms/*");
  await look();
  await expect(page.locator(".page > .status")).toBeEmpty();
  await expect(page.locator(".report[data-same=yes]")).toBeVisible();
});

test("a report that is open keeps working after a second answer changes it", async ({ page, browser }) => {
  const link = await openRoom(page, 2);
  await answer(browser, link, "Sam", "Yes, count me in");
  await page.getByRole("button", { name: "Check for answers" }).click();
  await expect(page.locator(".finding", { hasText: "Sam" })).toBeVisible();
  await answer(browser, link, "Tom", "No, leave me out");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator(".report h1")).toContainText("5");
  await expect(page.locator(".solar")).toHaveCount(1);
  await page.getByRole("button", { name: "Delete the room now" }).click();
  await expect(page.getByRole("heading", { name: "The room is deleted" })).toBeFocused();
  await expect(page.locator(".report")).toBeVisible();
});
