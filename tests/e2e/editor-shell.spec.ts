import { expect, test, type Page } from "@playwright/test";

// Шаг 3: оболочка редактора — зоны, лист A4, масштаб, undo/redo, автосохранение, экспорт.

async function openDemo(page: Page) {
  await page.goto("/dashboard");
  await page.getByTestId("create-demo").first().click();
  await page.waitForURL(/\/editor\/.+/);
  await expect(page.getByTestId("editor")).toBeVisible();
}

const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;

async function showZone(page: Page, zone: "steps" | "sheet" | "side") {
  if (!isDesktop(page)) await page.getByTestId(`mobile-tab-${zone}`).click();
  await expect(page.getByTestId(`zone-${zone}`)).toBeVisible();
}

test("лист A4 сохраняет пропорции 210×297 и номер страницы", async ({ page }) => {
  await openDemo(page);
  await showZone(page, "sheet");
  const box = await page.getByTestId("sheet-page").first().boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height / box!.width).toBeCloseTo(297 / 210, 2);
  await expect(page.getByTestId("zone-sheet")).toContainText("1 / 1");
  await expect(page.getByTestId("zone-sheet")).toContainText("Дилноза Каримова");
});

test("масштаб: по ширине, 100%, кнопки + и −", async ({ page }) => {
  await openDemo(page);
  await showZone(page, "sheet");
  const page1 = page.getByTestId("sheet-page").first();
  await expect(page.getByTestId("zoom-value")).toHaveText("По ширине");
  await page.getByTestId("zoom-value").click();
  await page.getByRole("menuitemradio", { name: "100%" }).click();
  await expect(page.getByTestId("zoom-value")).toHaveText("100%");
  expect(Math.round((await page1.boundingBox())!.width)).toBe(794);
  await page.getByRole("button", { name: "Уменьшить" }).click();
  await expect(page.getByTestId("zoom-value")).toHaveText("75%");
  await page.getByRole("button", { name: "Увеличить" }).click();
  await page.getByRole("button", { name: "Увеличить" }).click();
  await expect(page.getByTestId("zoom-value")).toHaveText("125%");
});

test("скрытие раздела убирает его с листа, Undo/Redo и горячие клавиши работают", async ({ page }) => {
  await openDemo(page);
  await showZone(page, "steps");
  await expect(page.getByTestId("undo")).toBeDisabled();
  await page.getByRole("button", { name: "Скрыть «Языки» с листа" }).click();
  await expect(page.getByTestId("zone-steps")).toContainText("Скрыт на листе");
  await showZone(page, "sheet");
  await expect(page.getByTestId("sheet-page").getByText("Языки", { exact: true })).toHaveCount(0);

  await page.getByTestId("undo").click();
  await expect(page.getByTestId("sheet-page").getByText("Языки", { exact: true })).toHaveCount(1);
  await page.getByTestId("redo").click();
  await expect(page.getByTestId("sheet-page").getByText("Языки", { exact: true })).toHaveCount(0);

  await page.locator("body").press("ControlOrMeta+z");
  await expect(page.getByTestId("sheet-page").getByText("Языки", { exact: true })).toHaveCount(1);
  await page.locator("body").press("ControlOrMeta+Shift+z");
  await expect(page.getByTestId("sheet-page").getByText("Языки", { exact: true })).toHaveCount(0);
});

test("изменение оформления автосохраняется и переживает перезагрузку", async ({ page }) => {
  await openDemo(page);
  await showZone(page, "side");
  const thumb = page.getByTestId("zone-side").getByRole("slider", { name: "Размер текста" });
  await thumb.focus();
  await thumb.press("ArrowRight");
  await thumb.press("ArrowRight");
  await expect(page.getByTestId("zone-side")).toContainText("11,5 pt");
  await expect(page.getByTestId("save-status")).toHaveAttribute("data-status", "saved");
  // two key presses inside 600 ms are one history step
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("zone-side")).toContainText("10,5 pt");
  await page.getByTestId("redo").click();
  await expect(page.getByTestId("save-status")).toHaveAttribute("data-status", "saved");
  await page.reload();
  await showZone(page, "side");
  await expect(page.getByTestId("zone-side")).toContainText("11,5 pt");
});

test("название проекта переименовывается из панели редактора", async ({ page }) => {
  await openDemo(page);
  await page.getByTestId("editor-title").click();
  await page.getByLabel("Название проекта").fill("Продажи — Uzbekistan");
  await page.getByLabel("Название проекта").press("Enter");
  await expect(page.getByTestId("editor-title")).toHaveText("Продажи — Uzbekistan");
  await page.goto("/dashboard");
  await expect(page.getByTestId("project-name")).toHaveText("Продажи — Uzbekistan");
});

test("меню экспорта: PDF и DOCX доступны, печать открывает диалог", async ({ page }) => {
  await openDemo(page);
  await page.evaluate(() => {
    (window as unknown as { __printed: number }).__printed = 0;
    window.print = () => void ((window as unknown as { __printed: number }).__printed += 1);
  });
  await page.getByTestId("export-menu").click();
  await expect(page.getByTestId("export-pdf")).not.toHaveAttribute("data-disabled", "");
  await expect(page.getByTestId("export-docx")).not.toHaveAttribute("data-disabled", "");
  await page.getByTestId("print").click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
});

test("печать выводит только лист A4", async ({ page }) => {
  await openDemo(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("editor")).toBeHidden();
  const printPage = page.locator(".print-page").first();
  await expect(printPage).toBeVisible();
  await expect(printPage).toContainText("Дилноза Каримова");
  const pdf = await page.pdf({ preferCSSPageSize: true });
  expect(pdf.byteLength).toBeGreaterThan(5000);
});

test("панели скрываются на компьютере, на мобильном работают вкладки", async ({ page }) => {
  await openDemo(page);
  if (isDesktop(page)) {
    await page.getByTestId("toggle-left").click();
    await expect(page.getByTestId("zone-steps")).toBeHidden();
    await page.getByTestId("toggle-right").click();
    await expect(page.getByTestId("zone-side")).toBeHidden();
    await expect(page.getByTestId("zone-sheet")).toBeVisible();
  } else {
    await expect(page.getByTestId("zone-steps")).toBeVisible();
    await expect(page.getByTestId("zone-sheet")).toBeHidden();
    await page.getByTestId("mobile-tab-sheet").click();
    await expect(page.getByTestId("zone-sheet")).toBeVisible();
    await expect(page.getByTestId("zone-steps")).toBeHidden();
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
