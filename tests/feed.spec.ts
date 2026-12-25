import { test, expect } from "@playwright/test";
test("feed → quiz → bookmark → offline", async ({ page, context }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/");
  const title = page.locator("h1");
  await expect(title).toBeVisible();
  const initial = await title.innerText();
  await page.getByLabel("Шаг", { exact: true }).click();
  await expect(page.locator(".sim p")).toContainText("SELECT");
  if (info.project.name === "mobile") {
    const session = await context.newCDPSession(page);
    for (const [i, y] of [340, 290, 230, 180, 120, 80].entries())
      await session.send("Input.dispatchTouchEvent", {
        type: i ? "touchMove" : "touchStart",
        touchPoints: [{ x: 145, y }],
      });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  } else await page.keyboard.press("ArrowDown");
  await expect(title).not.toHaveText(initial);
  await page.getByLabel("Поиск").click();
  await page.getByPlaceholder("Искать по урокам").fill("epoll");
  await page.locator("dialog .topic").first().click();
  await page.getByText("Читать до EAGAIN", { exact: true }).click();
  await expect(page.getByText("Верно", { exact: true })).toBeVisible();
  await page.getByLabel("Закладка", { exact: true }).click();
  await expect(page.getByLabel("Закладка", { exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByText("Уже знаю").click();
  await expect(page.locator(".lesson")).toContainText("Повторение ");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.reload();
  await page.locator("footer").getByText("Закладки").click();
  await expect(title).toContainText("сокет");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  expect(errors).toEqual([]);
});
