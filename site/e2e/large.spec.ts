import { expect, test } from "@playwright/test";

test("a group of 1,500 can answer and open its report", async ({ page, browser }) => {
  test.setTimeout(60_000);
  const lines: string[] = [];
  for (let i = 0; i < 12_000; i++) {
    const when = new Date(Date.UTC(2025, 0, 1) + i * 40 * 60_000).toISOString();
    const [y, m, d] = when.slice(0, 10).split("-");
    const who = i < 1500 ? i : (i * i) % 400;
    lines.push(
      `${d}/${m}/${y}, ${when.slice(11, 16)} - Person ${who}: remark ${i % 97} about topic ${i % 1009}`,
    );
  }
  const file = { name: "chat.txt", mimeType: "text/plain", buffer: Buffer.from(lines.join("\n")) };
  await page.goto("/");
  await page.locator("#export-file").setInputFiles(file);
  await page.getByLabel("Which one is you?").selectOption("Person 1");
  await page.getByLabel("How many people must say yes?").fill("2");
  await page.getByRole("button", { name: "Create the invite link" }).click();
  const link = await page.getByLabel("Invite link").inputValue();

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(link);
  await guest.getByLabel("Your own export of this chat").setInputFiles(file);
  await guest.getByLabel("Who are you in this chat?").selectOption("Person 4");
  await expect(guest.locator(".finding-note")).toContainText("matches yours");
  await guest.getByLabel("Yes, count me in").check();
  await guest.getByRole("button", { name: "Send my answer" }).click();
  await expect(guest.getByRole("heading", { name: "Your answer is in" })).toBeVisible();

  await page.getByRole("button", { name: "Check for answers" }).click();
  await expect(page.locator(".report h1")).toHaveText("The shape of 1500 people", { timeout: 20_000 });
  // The page still reacts while 1,500 planets are on screen.
  const wait = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const begin = performance.now();
        let frames = 0;
        const tick = () =>
          ++frames === 20 ? resolve((performance.now() - begin) / 20) : requestAnimationFrame(tick);
        requestAnimationFrame(tick);
      }),
  );
  expect(wait).toBeLessThan(250);
});
