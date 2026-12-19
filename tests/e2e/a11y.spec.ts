import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Шаг 16: доступность (WCAG 2.1 AA) ключевых экранов в обеих темах.
test.describe("доступность", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name === "tablet", "достаточно компьютера и телефона"));

  async function audit(page: Page, label: string) {
    const r = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      // the resume sheet is user content in user-chosen colours; it is checked as a document, not as UI
      .exclude("[data-testid='sheet-scroll']")
      .exclude(".r-page")
      .exclude("[data-testid='site-preview']")
      .analyze();
    const issues = r.violations.map((v) => `${label}: ${v.id} (${v.impact}) ×${v.nodes.length} — ${v.nodes[0]?.target.join(" ")} ${v.nodes[0]?.html.slice(0, 160)}`);
    expect(issues, issues.join("\n")).toEqual([]);
  }

  for (const theme of ["light", "dark"] as const) {
    test(`главная, дашборд, редактор и сайт — ${theme === "light" ? "светлая" : "тёмная"} тема`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.addInitScript((t) => localStorage.setItem("cvcraft:settings", JSON.stringify({ state: { theme: t, aiProvider: "auto" }, version: 1 })), theme);
      await page.goto("/");
      await audit(page, "главная");
      await page.goto("/dashboard");
      await audit(page, "пустой дашборд");
      await page.getByTestId("create-demo").first().click();
      await page.waitForURL(/\/editor\/.+/);
      await expect(page.getByTestId("editor")).toBeVisible();
      await audit(page, "редактор");
      await page.goto("/dashboard");
      await expect(page.getByTestId("project-card")).toHaveCount(1);
      await audit(page, "дашборд");
      await page.goto(page.url().replace(/\/dashboard$/, "") + "/ui-kit");
      await audit(page, "UI-кит");
    });
  }
});
