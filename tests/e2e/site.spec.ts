import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";

// Шаги 13–14: сайт-портфолио, предпросмотр устройств, публикация, обновление, снятие, ZIP.
async function openSite(page: Page) {
  await page.goto("/dashboard");
  await page.getByTestId("create-demo").first().click();
  await page.waitForURL(/\/editor\/.+/);
  await page.getByTestId("open-site").click();
  await page.waitForURL(/\/site$/);
  await expect(page.getByTestId("site-editor")).toBeVisible();
}
const desktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 768;
const preview = (page: Page) => page.frameLocator('[data-testid="site-preview"]');

test("сайт собирается из резюме, шаблоны и секции меняют предпросмотр", async ({ page }) => {
  await openSite(page);
  if (!desktop(page)) await page.getByRole("tab", { name: "Предпросмотр" }).click();
  await expect(preview(page).locator("h1")).toHaveText("Дилноза Каримова");
  await expect(preview(page).locator("#experience")).toContainText("Ведущий менеджер по продажам");
  await expect(preview(page).locator("#skills")).toContainText("amoCRM");
  if (!desktop(page)) await page.getByRole("tab", { name: "Настройки" }).click();
  await page.getByTestId("site-template-editorial").click();
  await page.getByRole("button", { name: "Скрыть «Навыки»" }).click();
  if (!desktop(page)) await page.getByRole("tab", { name: "Предпросмотр" }).click();
  await expect(preview(page).locator("body")).toHaveClass(/tpl-editorial/);
  await expect(preview(page).locator("#skills")).toHaveCount(0);
});

test("предпросмотр на компьютере, планшете и смартфоне", async ({ page }) => {
  test.skip(!desktop(page), "переключатель устройств — на широком экране");
  await openSite(page);
  for (const [id, w] of [["tablet", "820"], ["mobile", "390"], ["desktop", "1280"]] as const) {
    await page.getByTestId(`device-${id}`).click();
    await expect(page.getByTestId("site-preview")).toHaveAttribute("data-width", w);
  }
  await page.getByTestId("device-mobile").click();
  // the mobile layout really reflows: no horizontal overflow inside the frame
  const overflow = await preview(page).locator("html").evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("публикация: ссылка, свои шрифты, CSP, PDF, обновление и снятие", async ({ page, request }) => {
  test.skip(!desktop(page), "публикация одинакова на всех экранах");
  test.setTimeout(120_000);
  await openSite(page);
  await page.getByTestId("site-publish").click();
  await page.getByTestId("site-published").click();
  const url = await page.getByTestId("site-url").inputValue();
  expect(url).toMatch(/\/p\/dilnoza-karimova-[0-9a-f]{4}$/);

  const pub = await page.context().newPage();
  const res = await pub.goto(url);
  expect(res!.status()).toBe(200);
  expect(res!.headers()["content-security-policy"]).toContain("default-src 'none'");
  await expect(pub.locator("h1")).toHaveText("Дилноза Каримова");
  const fontOk = await pub.evaluate(async () => {
    await document.fonts.ready;
    await document.fonts.load("700 40px Unbounded", "Д");
    return document.fonts.check("700 40px Unbounded", "Д");
  });
  expect(fontOk).toBe(true);
  const pdf = await request.get(`${url}/resume.pdf`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");

  // update: change template, publish again → same address, new look
  await page.keyboard.press("Escape");
  await page.getByTestId("site-template-grid").click();
  await page.getByTestId("site-published").click();
  await page.getByTestId("site-update").click();
  await expect(page.getByText("Сайт обновлён", { exact: true })).toBeVisible({ timeout: 60_000 });
  await pub.reload();
  await expect(pub.locator("body")).toHaveClass(/tpl-grid/);

  // someone else's token cannot touch it
  const slug = url.split("/p/")[1];
  const forged = await request.delete(`/api/publish/${slug}`, { headers: { authorization: "Bearer nope" } });
  expect(forged.status()).toBe(403);

  // the popover may still be open after «Обновить» — open it only if it is closed
  await page.bringToFront();
  if (!(await page.getByTestId("site-unpublish").isVisible())) await page.getByTestId("site-published").click();
  await page.getByTestId("site-unpublish").click();
  await page.getByTestId("site-unpublish-confirm").click();
  await expect(page.getByTestId("site-publish")).toBeVisible();
  expect((await request.get(url)).status()).toBe(404);
});

test("ZIP содержит HTML, CSS, JS, шрифты, фото проектов и PDF резюме", async ({ page }) => {
  test.skip(!desktop(page), "архив одинаков на всех экранах");
  test.setTimeout(120_000);
  await openSite(page);
  await page.getByTestId("site-project-add").click();
  await expect(page.getByTestId("site-project")).toHaveCount(1);
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), page.getByTestId("site-zip").click()]);
  const zip = await JSZip.loadAsync(await readFile((await dl.path())!));
  const names = Object.keys(zip.files);
  for (const f of ["index.html", "styles.css", "script.js", "resume.pdf"]) expect(names).toContain(f);
  expect(names.some((n) => /^fonts\/.+\.woff2$/.test(n))).toBe(true);
  const html = await zip.file("index.html")!.async("string");
  expect(html).toContain('<link rel="stylesheet" href="styles.css">');
  expect(html).toContain("Новый проект");
  const css = await zip.file("styles.css")!.async("string");
  expect(css).toMatch(/url\(fonts\//);
});
