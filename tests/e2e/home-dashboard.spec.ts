import { expect, test, type Page } from "@playwright/test";

// Шаг 2: главная и дашборд проектов. IndexedDB у каждого теста своя (новый контекст браузера).

async function createBlank(page: Page) {
  await page.goto("/dashboard");
  await page.getByTestId("create-resume").first().click();
  await page.waitForURL(/\/editor\/.+/);
  await expect(page.getByTestId("editor-title")).toHaveText("Новое резюме");
}

test.describe("главная", () => {
  test("первый экран: заголовок, лист с подсветкой и анализ вакансии", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Резюме на лист A4, сверенное с вакансией");
    await expect(page.locator("mark.marker").first()).toBeVisible();
    await expect(page.getByLabel("Пример анализа вакансии")).toContainText("78%");
    await expect(page.getByRole("heading", { name: "Пять разных композиций" })).toBeVisible();
    await expect(page.getByText("Креативный", { exact: true })).toBeAttached();
  });

  test("«Новое резюме» создаёт проект и открывает его", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("create-resume").first().click();
    await page.waitForURL(/\/editor\/.+/);
    await expect(page.getByTestId("editor-title")).toHaveText("Новое резюме");
  });

  test("«Открыть пример» создаёт заполненное резюме", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("create-demo").first().click();
    await page.waitForURL(/\/editor\/.+/);
    await expect(page.getByTestId("editor-title")).toHaveText("Менеджер по продажам B2B — пример");
  });
});

test.describe("дашборд", () => {
  test("пустое состояние предлагает три способа начать", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Пока ни одного резюме" })).toBeVisible();
    await expect(page.getByTestId("create-resume")).toBeVisible();
    await expect(page.getByTestId("import-resume")).toBeVisible();
    await expect(page.getByTestId("create-demo")).toBeVisible();
  });

  test("карточка показывает название, время изменения и открывается", async ({ page }) => {
    await createBlank(page);
    await page.goto("/dashboard");
    const card = page.getByTestId("project-card");
    await expect(card).toHaveCount(1);
    await expect(card).toContainText("только что");
    await card.getByTestId("project-name").click();
    await expect(page.getByTestId("editor-title")).toHaveText("Новое резюме");
  });

  test("переименование через меню, Enter сохраняет, Escape отменяет", async ({ page }) => {
    await createBlank(page);
    await page.goto("/dashboard");
    await page.getByTestId("project-menu").click();
    await page.getByRole("menuitem", { name: "Переименовать" }).click();
    const input = page.getByTestId("rename-input");
    await expect(input).toBeFocused();
    await input.fill("Продажи — Ташкент");
    await input.press("Enter");
    await expect(page.getByTestId("project-name")).toHaveText("Продажи — Ташкент");

    await page.getByTestId("project-menu").click();
    await page.getByRole("menuitem", { name: "Переименовать" }).click();
    await page.getByTestId("rename-input").fill("Не сохранится");
    await page.getByTestId("rename-input").press("Escape");
    await expect(page.getByTestId("project-name")).toHaveText("Продажи — Ташкент");

    await page.reload();
    await expect(page.getByTestId("project-name")).toHaveText("Продажи — Ташкент");
  });

  test("дублирование создаёт копию со всеми данными", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByTestId("create-demo").click();
    await page.waitForURL(/\/editor\/.+/);
    await page.goto("/dashboard");
    await page.getByTestId("project-menu").click();
    await page.getByRole("menuitem", { name: "Дублировать" }).click();
    await expect(page.getByTestId("project-card")).toHaveCount(2);
    await expect(page.getByTestId("project-count")).toHaveText("2 проекта на этом устройстве");
    await page.getByTestId("project-name").filter({ hasText: "(копия)" }).click();
    await expect(page.getByTestId("editor-title")).toContainText("(копия)");
    await expect(page.getByText("Дилноза Каримова").first()).toBeAttached();
  });

  test("удаление требует подтверждения и отменяется из уведомления", async ({ page }) => {
    await createBlank(page);
    await page.goto("/dashboard");
    await page.getByTestId("project-menu").click();
    await page.getByRole("menuitem", { name: "Удалить" }).click();
    await expect(page.getByRole("dialog")).toContainText("Удалить «Новое резюме»?");
    await page.getByRole("button", { name: "Оставить" }).click();
    await expect(page.getByTestId("project-card")).toHaveCount(1);

    await page.getByTestId("project-menu").click();
    await page.getByRole("menuitem", { name: "Удалить" }).click();
    await page.getByTestId("confirm-delete").click();
    await expect(page.getByRole("heading", { name: "Пока ни одного резюме" })).toBeVisible();
    await page.getByRole("button", { name: "Вернуть" }).click();
    await expect(page.getByTestId("project-card")).toHaveCount(1);
  });

  test("импорт отклоняет неподходящий формат и испорченный PDF", async ({ page }) => {
    await page.goto("/dashboard");
    await page.getByTestId("import-resume").click();
    await page.getByTestId("import-input").setInputFiles({ name: "cv.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
    await expect(page.getByText("Этот формат не подходит", { exact: true })).toBeVisible();
    await page.getByTestId("import-input").setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
    // a broken PDF is read on the server and rejected with a clear reason
    await expect(page.getByText("Импорт не удался", { exact: true })).toBeVisible();
  });

  test("несуществующий проект показывает понятное сообщение", async ({ page }) => {
    await page.goto("/editor/nope");
    await expect(page.getByRole("heading", { name: "Проект не найден на этом устройстве" })).toBeVisible();
  });
});
