import { expect, test, type Page } from "@playwright/test";

// Шаги 4–7: шаблоны, пагинация, форма, визуальное редактирование, версии.

async function openDemo(page: Page) {
  await page.goto("/dashboard");
  await page.getByTestId("create-demo").first().click();
  await page.waitForURL(/\/editor\/.+/);
  await expect(page.getByTestId("editor")).toBeVisible();
}
const desktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;
async function zone(page: Page, z: "steps" | "sheet" | "side") {
  if (!desktop(page)) await page.getByTestId(`mobile-tab-${z}`).click();
}
const sheet = (page: Page) => page.getByTestId("sheet-page");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==", "base64");

test.describe("шаблоны и оформление", () => {
  test("пять шаблонов дают разную композицию", async ({ page }) => {
    test.skip(!desktop(page), "галерея проверяется на компьютере");
    await openDemo(page);
    const expectations: Record<string, { side: boolean }> = {
      classic: { side: false },
      minimal: { side: false },
      corporate: { side: true },
      creative: { side: true },
      tech: { side: true },
    };
    for (const [id, exp] of Object.entries(expectations)) {
      await page.getByTestId("open-templates").click();
      await expect(page.getByTestId("template-gallery").locator(".r-page")).toHaveCount(5);
      await page.getByTestId(`template-${id}`).click();
      await expect(sheet(page).first().locator(`.tpl-${id}`)).toBeVisible();
      await expect(sheet(page).first().locator(".r-side")).toHaveCount(exp.side ? 1 : 0);
      await expect(sheet(page).first()).toContainText("Дилноза Каримова");
    }
    // the corporate layout keeps skills in the side column
    await page.getByTestId("open-templates").click();
    await page.getByTestId("template-corporate").click();
    await expect(sheet(page).first().locator(".r-side")).toContainText("amoCRM");
  });

  test("палитра и фон меняют лист, отменяются", async ({ page }) => {
    await openDemo(page);
    await zone(page, "side");
    await page.getByRole("radio", { name: "Изумруд" }).click();
    await page.getByRole("radio", { name: "Холодный серый" }).click();
    await zone(page, "sheet");
    const bg = await sheet(page).first().locator(".r-page").evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).toBe("rgb(246, 248, 250)");
    const title = sheet(page).first().locator(".r-sec-title").first();
    await expect(title).toHaveCSS("color", "rgb(15, 84, 70)");
    await page.getByTestId("undo").click();
    await page.getByTestId("undo").click();
    await expect(title).toHaveCSS("color", "rgb(31, 58, 138)");
  });

  test("переполнение переносит контент на вторую страницу и предлагает сжать", async ({ page }) => {
    await openDemo(page);
    await zone(page, "steps");
    await page.getByTestId("step").filter({ hasText: "Опыт работы" }).click();
    await page.getByTestId("item-toggle").first().click();
    const lines = Array.from({ length: 40 }, (_, i) => `Достижение номер ${i + 1}: рост продаж в регионе`).join("\n");
    await page.getByLabel("Достижения", { exact: true }).fill(lines);
    await zone(page, "sheet");
    await expect(sheet(page)).toHaveCount(2);
    await expect(page.getByTestId("overflow-banner")).toContainText("2 страницы");
    // nothing is clipped: last achievement is on page 2
    await expect(sheet(page).nth(1)).toContainText("Достижение номер 40");
    // each page keeps A4 proportions
    const box = await sheet(page).nth(1).boundingBox();
    expect(box!.height / box!.width).toBeCloseTo(297 / 210, 2);
  });
});

test.describe("форма", () => {
  test("личные данные: ввод сразу на листе, проверка почты, фото", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByTestId("create-resume").first().click();
    await page.waitForURL(/\/editor\/.+/);
    await zone(page, "steps");
    await page.getByTestId("step").filter({ hasText: "Личные данные" }).click();
    await page.getByLabel("Имя и фамилия").fill("Тимур Алиев");
    await page.getByLabel("Почта").fill("timur@mail");
    await page.getByLabel("Почта").blur();
    await expect(page.getByText("Проверьте адрес: нужен вид name@mail.com")).toBeVisible();
    await page.getByLabel("Почта").fill("timur@mail.uz");
    await page.getByTestId("photo-input").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByTestId("crop-preview")).toBeVisible();
    await page.getByTestId("photo-save").click();
    await expect(page.getByAltText("Фото в резюме")).toBeVisible();
    await zone(page, "sheet");
    await expect(sheet(page).first()).toContainText("Тимур Алиев");
    await expect(sheet(page).first()).toContainText("timur@mail.uz");
  });

  test("опыт: новая запись с датами и пунктами, навыки и языки", async ({ page }) => {
    await openDemo(page);
    await zone(page, "steps");
    await page.getByTestId("step").filter({ hasText: "Опыт работы" }).click();
    await page.getByTestId("item-add").click();
    await page.getByLabel("Должность").fill("Стажёр отдела продаж");
    await page.getByLabel("Компания").fill("Артель");
    await page.getByLabel("Начало").fill("2018-06");
    await page.getByLabel("Обязанности", { exact: true }).fill("Звонки клиентам\nПодготовка КП");
    await page.getByTestId("step-next").click();
    await expect(page.getByTestId("step-title")).toHaveText("Образование");
    await page.getByTestId("steps-back").click();
    await page.getByTestId("step").filter({ hasText: "Навыки" }).click();
    await page.getByTestId("skill-input").fill("Bitrix24, Excel");
    await page.getByTestId("skill-input").press("Enter");
    await zone(page, "sheet");
    const s = sheet(page).first();
    await expect(s).toContainText("Стажёр отдела продаж");
    await expect(s).toContainText("июн 2018");
    await expect(s).toContainText("Подготовка КП");
    await expect(s).toContainText("Bitrix24");
  });

  test("удаление записи возвращается из уведомления", async ({ page }) => {
    await openDemo(page);
    await zone(page, "steps");
    await page.getByTestId("step").filter({ hasText: "Опыт работы" }).click();
    await expect(page.getByTestId("item-toggle")).toHaveCount(2);
    await page.getByTestId("item-delete").first().click();
    await expect(page.getByTestId("item-toggle")).toHaveCount(1);
    await page.getByRole("button", { name: "Вернуть" }).click();
    await expect(page.getByTestId("item-toggle")).toHaveCount(2);
    await expect(page.getByTestId("item-toggle").first()).toContainText("Ведущий менеджер");
  });
});

test.describe("визуальное редактирование", () => {
  test("порядок разделов меняется с клавиатуры, раздел удаляется и добавляется", async ({ page }) => {
    await openDemo(page);
    await zone(page, "steps");
    const titles = () => page.getByTestId("section-list").getByTestId("step").locator("span.text-sm").allTextContents();
    expect((await titles())[0]).toBe("Опыт работы");
    const handle = page.getByTestId("section-list").getByTestId("drag-handle").first();
    await handle.focus();
    for (const key of ["Space", "ArrowDown", "Space"]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(250); // dnd-kit animates between steps; a person presses slower than this
    }
    await expect.poll(async () => JSON.stringify(await titles())).toBe(JSON.stringify(["Образование", "Опыт работы", "Навыки", "Языки"]));

    await page.getByRole("button", { name: "Удалить раздел «Языки»" }).click({ force: true });
    await expect.poll(titles).toEqual(["Образование", "Опыт работы", "Навыки"]);
    await page.getByRole("button", { name: "Вернуть" }).click();
    await expect.poll(titles).toContain("Языки");

    await page.getByTestId("add-section").click();
    await page.getByRole("menuitem", { name: "Проекты" }).click();
    await expect(page.getByTestId("step-title")).toHaveText("Проекты");
  });

  test("текст правится прямо на листе и открывает поле в форме", async ({ page }) => {
    await openDemo(page);
    await zone(page, "sheet");
    const name = sheet(page).first().locator('[data-path="personal.fullName"]');
    await name.click();
    await name.press("ControlOrMeta+a");
    await name.pressSequentially("Дилноза Ахмедова");
    await name.press("Enter");
    await expect(sheet(page).first()).toContainText("Дилноза Ахмедова");
    await zone(page, "steps");
    await expect(page.getByTestId("step-title")).toHaveText("Личные данные");
    await expect(page.getByLabel("Имя и фамилия")).toHaveValue("Дилноза Ахмедова");
    await page.getByTestId("undo").click();
    await expect(page.getByLabel("Имя и фамилия")).toHaveValue("Дилноза Каримова");
  });

  test("раздел перемещается кнопкой у заголовка на листе", async ({ page }) => {
    test.skip(!desktop(page), "кнопки появляются при наведении");
    await openDemo(page);
    const titles = sheet(page).first().locator(".r-sec-title [data-path$='.title']");
    await expect(titles.first()).toHaveText("Опыт работы");
    await sheet(page).first().locator(".r-sec-title").first().hover();
    await page.getByRole("button", { name: "Опустить раздел «Опыт работы»" }).click();
    await expect(titles.first()).toHaveText("Образование");
  });

  test("версии: новая версия, переключение и история снимков", async ({ page }) => {
    await openDemo(page);
    await page.getByTestId("version-menu").click();
    await page.getByTestId("version-new").click();
    await page.getByTestId("name-input").fill("Под Bitrix-вакансию");
    await page.getByTestId("name-submit").click();
    await expect(page.getByTestId("version-menu")).toHaveText(/Под Bitrix-вакансию/);
    await zone(page, "sheet");
    const name = sheet(page).first().locator('[data-path="personal.title"]');
    await name.click();
    await name.press("ControlOrMeta+a");
    await name.pressSequentially("Руководитель продаж");
    await name.press("Enter");
    await expect(page.getByTestId("save-status")).toHaveAttribute("data-status", "saved");

    await page.getByTestId("version-menu").click();
    await page.getByRole("menuitemradio", { name: /Основная версия/ }).click();
    await expect(page.getByTestId("version-menu")).toHaveText(/Основная версия/);
    await expect(sheet(page).first()).toContainText("Менеджер по продажам B2B");

    await page.getByTestId("version-menu").click();
    await page.getByTestId("history-open").click();
    await page.getByTestId("snapshot-now").click();
    await expect(page.getByTestId("snapshot-list").locator("li")).toHaveCount(1);
  });

  test("проект выгружается в JSON и загружается обратно на дашборде", async ({ page }) => {
    await openDemo(page);
    await page.getByTestId("version-menu").click();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: "Скачать проект (JSON)" }).click()]);
    const path = await download.path();
    await page.goto("/dashboard");
    await page.getByTestId("import-json-input").setInputFiles(path!);
    await expect(page.getByTestId("project-card")).toHaveCount(2);
  });
});
