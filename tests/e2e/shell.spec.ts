import { expect, test } from "@playwright/test";

// Шаг 1: каркас, дизайн-система, общий layout.

test.describe("каркас приложения", () => {
  test("главная, дашборд и UI-кит открываются без ошибок в консоли", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));

    for (const path of ["/", "/dashboard", "/ui-kit"]) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(200);
      await expect(page.getByRole("banner")).toBeVisible();
      await expect(page.locator("h1")).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test("нет горизонтальной прокрутки", async ({ page }) => {
    for (const path of ["/", "/dashboard", "/ui-kit"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });

  test("несуществующая страница отдаёт 404 с понятным текстом", async ({ page }) => {
    const res = await page.goto("/net-takoy-stranicy");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Такой страницы нет" })).toBeVisible();
    await page.getByRole("link", { name: "На главную", exact: true }).click();
    await expect(page).toHaveURL("/");
  });

  test("тема переключается и сохраняется после перезагрузки", async ({ page }) => {
    await page.goto("/ui-kit");
    await page.getByTestId("theme-switch").click();
    await page.getByRole("menuitemradio", { name: "Тёмная" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const bg = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
    expect(bg).toBe("rgb(21, 24, 29)");
  });

  test("выбор AI-провайдера сохраняется", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("provider-switch").click();
    await page.getByRole("menuitemradio").filter({ hasText: /^Groq/ }).click();
    await page.reload();
    await page.getByTestId("provider-switch").click();
    await expect(page.getByRole("menuitemradio").filter({ hasText: /^Groq/ })).toHaveAttribute("aria-checked", "true");
  });

  test("шрифты с кириллицей загружаются с собственного сервера", async ({ page }) => {
    await page.goto("/ui-kit");
    await page.evaluate(() => document.fonts.ready);
    const loaded = await page.evaluate(async () => {
      const families = ["Golos Text", "PT Serif", "Manrope", "Inter", "IBM Plex Sans", "IBM Plex Mono", "Unbounded"];
      const out: Record<string, boolean> = {};
      for (const f of families) {
        await document.fonts.load(`16px "${f}"`, "Ёж");
        out[f] = document.fonts.check(`16px "${f}"`, "Ёж");
      }
      return out;
    });
    for (const [family, ok] of Object.entries(loaded)) expect(ok, family).toBe(true);
  });

  test("диалог закрывается по Escape и возвращает фокус", async ({ page }) => {
    await page.goto("/ui-kit");
    const trigger = page.getByRole("button", { name: "Удалить проект…" });
    await trigger.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("уведомление появляется и предлагает действие", async ({ page }) => {
    await page.goto("/ui-kit");
    await page.getByRole("button", { name: "Показать уведомление" }).click();
    await expect(page.getByText("Раздел «Рекомендации» удалён", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Вернуть" }).click();
    await expect(page.getByText("Раздел возвращён", { exact: true })).toBeVisible();
  });
});
