import { expect, test } from "@playwright/test";
import { answer, openOwnExport, openRoom } from "./helpers.ts";

test("the report opens only once enough members agree, and respects every choice", async ({
  page,
  browser,
}) => {
  const link = await openRoom(page);
  await expect(page.locator(".count")).toHaveText("1 of 3 people have said yes");
  await expect(page.locator(".report")).toHaveCount(0);

  await answer(browser, link, "Léo", "No, leave me out");
  await answer(browser, link, "Sam", "Yes, count me in");
  await page.getByRole("button", { name: "Check for answers" }).click();
  await expect(page.locator(".count")).toHaveText("2 of 3 people have said yes");

  await answer(browser, link, "Priya", "Yes, but hide my name");
  await page.getByRole("button", { name: "Check for answers" }).click();
  const report = page.locator(".report");
  await expect(report).toBeVisible();
  await expect(report).toContainText("Maya");
  await expect(report).toContainText("Member A");
  // Léo said no, Priya is hidden, and Inès and Tom never answered.
  for (const name of ["Léo", "Priya", "Inès", "Tom"]) await expect(report).not.toContainText(name);
});

test("a reload keeps the room and the encrypted export; a closed tab needs the file again", async ({
  page,
  browser,
  context,
}) => {
  const link = await openRoom(page, 2);
  await answer(browser, link, "Sam", "Yes, count me in");
  await page.reload();
  await expect(page.locator(".report")).toContainText("Maya");

  // Nothing readable is on disk.
  const stored = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open("groupchat-autopsy");
      r.onsuccess = () => resolve(r.result);
    });
    const rows = await new Promise<{ data: ArrayBuffer }[]>((resolve) => {
      const r = db.transaction("export").objectStore("export").getAll();
      r.onsuccess = () => resolve(r.result);
    });
    return rows.map((row) => new TextDecoder("latin1").decode(row.data)).join("");
  });
  expect(stored.length).toBeGreaterThan(200_000);
  expect(stored).not.toContain("Maya");

  await page.close();
  const later = await context.newPage();
  await later.goto("/room");
  await expect(later.getByRole("heading", { name: "Drop the same export again" })).toBeVisible();
  await later.locator("#export-file").setInputFiles({
    name: "x.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("01/02/2025, 10:00 - Zed: hi\n01/02/2025, 10:01 - Yan: hi\n"),
  });
  await expect(later.getByRole("alert")).toContainText("This is a different chat");
  await later.locator("#export-file").setInputFiles("public/samples/demo-chat.txt");
  await expect(later.locator(".report")).toContainText("Maya");
});

test("deleting the room removes it from the server and the export from the browser", async ({
  page,
  request,
  browser,
}) => {
  const link = await openRoom(page);
  const id = /#r=([^&]+)/.exec(link)?.[1];
  expect((await request.get(`/api/rooms/${id}`)).status()).toBe(200);
  await page.getByRole("button", { name: "Delete the room now" }).click();
  await expect(page.getByRole("heading", { name: "The room is deleted" })).toBeVisible();
  expect((await request.get(`/api/rooms/${id}`)).status()).toBe(404);
  await page.goto("/room");
  await expect(page.getByRole("heading", { name: "There is no open room" })).toBeVisible();

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(link);
  await guest.getByLabel("Who are you in this chat?").selectOption("Sam");
  await guest.getByLabel("Yes, count me in").check();
  await openOwnExport(guest);
  await guest.getByRole("button", { name: "Send my answer" }).click();
  await expect(guest.locator(".join > .status")).toContainText("no longer exists");
});

test("no request ever carries the salt or a name", async ({ page, browser }) => {
  const seen: string[] = [];
  const context = await browser.newContext();
  const guest = await context.newPage();
  for (const p of [page, guest])
    p.on("request", (r) =>
      seen.push(`${r.url().replace(/#.*/, "")} ${JSON.stringify(r.headers())} ${r.postData() ?? ""}`),
    );
  const link = await openRoom(page);
  const salt = /&s=([^&]+)/.exec(link)?.[1] as string;
  await guest.goto(link);
  await guest.getByLabel("Who are you in this chat?").selectOption("Sam");
  await guest.getByLabel("Yes, count me in").check();
  await openOwnExport(guest);
  await guest.getByRole("button", { name: "Send my answer" }).click();
  await expect(guest.getByRole("heading", { name: "Your answer is in" })).toBeVisible();
  expect(seen.some((r) => r.includes("/consent"))).toBe(true);
  for (const request of seen)
    for (const secret of [salt, "Maya", "Priya", "&n=", "lasagna"]) expect(request).not.toContain(secret);
});

test("no answer is chosen in advance", async ({ page, browser }) => {
  const link = await openRoom(page);
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(link);
  await expect(guest.getByRole("radio", { checked: true })).toHaveCount(0);
  await guest.getByLabel("Who are you in this chat?").selectOption("Sam");
  await guest.getByRole("button", { name: "Send my answer" }).click();
  await expect(guest.locator(".join > .status")).toHaveText("Pick one of the three answers.");
});

test("a damaged invite is explained", async ({ page }) => {
  await page.goto("/join#r=oops");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This invite link is incomplete");
});

test("the invite link is not enough: a stranger's chat is refused, and so is no chat", async ({
  page,
  browser,
}) => {
  const link = await openRoom(page);
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(link);
  await guest.getByLabel("Who are you in this chat?").selectOption("Sam");
  await guest.getByLabel("Yes, count me in").check();
  const send = guest.getByRole("button", { name: "Send my answer" });
  await send.click();
  const status = guest.locator(".join > .status");
  await expect(status).toContainText("Open your own export");

  const other = Array.from(
    { length: 200 },
    (_, i) => `01/02/2025, 10:00 - Sam: an unrelated remark number ${i}`,
  ).join("\n");
  await guest
    .getByLabel("Your own export of this chat")
    .setInputFiles({ name: "other.txt", mimeType: "text/plain", buffer: Buffer.from(other) });
  await expect(guest.locator(".proof")).toContainText("200 messages read");
  await send.click();
  await expect(status).toContainText("Your export doesn't match this group");

  // The same person with the right chat gets through, and the refused try left no answer.
  await page.getByRole("button", { name: "Check for answers" }).click();
  await expect(page.locator(".count")).toHaveText("1 of 3 people have said yes");
  await openOwnExport(guest);
  await send.click();
  await expect(guest.getByRole("heading", { name: "Your answer is in" })).toBeVisible();
});
