import { expect, test, type Page, type Route } from "@playwright/test";

// Шаги 9–11: AI в интерфейсе, анализ вакансии с подсветкой, переход в тренажёр.
// Ответы AI и Navyk подменяются — проверяем поведение интерфейса, а не модели.

const desktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;
async function zone(page: Page, z: "steps" | "sheet" | "side") {
  if (!desktop(page)) await page.getByTestId(`mobile-tab-${z}`).click();
}
const sheet = (page: Page) => page.getByTestId("sheet-page").first();
const ok = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

const VACANCY = "Менеджер по ключевым клиентам. Требования: B2B-продажи от 3 лет, amoCRM, Bitrix24, английский C1.";
const ANALYSIS = {
  title: "Менеджер по ключевым клиентам",
  score: 62,
  provider: "gemini",
  requirements: [
    { id: "r1", text: "Опыт в amoCRM", kind: "must", category: "skill", status: "matched", evidence: [{ path: "sections.2.items.2.name", quote: "amoCRM" }] },
    { id: "r2", text: "Рост выручки", kind: "nice", category: "experience", status: "matched", evidence: [{ path: "sections.0.items.0.achievements.0", quote: "Увеличила выручку направления на 34%" }] },
    { id: "r3", text: "Bitrix24", kind: "must", category: "skill", status: "missing", evidence: [] },
  ],
  ats: [{ id: "a1", severity: "high", text: "Добавьте ключевое слово «ключевые клиенты» в описание опыта" }],
  keywords: [
    { word: "amoCRM", inResume: true },
    { word: "Bitrix24", inResume: false },
  ],
};

async function openDemo(page: Page) {
  await page.route("**/api/health", (r) => ok(r, { ai: {}, trainer: { configured: true } }));
  await page.goto("/dashboard");
  await page.getByTestId("create-demo").first().click();
  await page.waitForURL(/\/editor\/.+/);
  await expect(page.getByTestId("editor")).toBeVisible();
}

test("улучшение: сравнение «было — стало», правка с новыми фактами не отмечена, применяется одним шагом", async ({ page }) => {
  let sentProvider = "";
  await page.route("**/api/ai/improve", (route) => {
    sentProvider = route.request().headers()["x-ai-provider"];
    return ok(route, {
      provider: "groq",
      fallback: true,
      changes: [
        { path: "summary", before: "Пять лет…", after: "Пять лет в B2B-продажах оборудования и SaaS: веду сделку от первого звонка до договора.", reason: "Короче" },
        { path: "sections.0.items.0.duties.1", before: "Ведение 40 ключевых клиентов", after: "Вела 40 ключевых клиентов и увеличила их число на 70%", reason: "", flagged: "new-entity", newEntities: ["70%"] },
        { path: "sections.0.items.0.duties.0", before: "Продажи…", after: "Играла ключевую роль в продажах", reason: "", styleNotes: ["«ключевая роль»"] },
      ],
    });
  });
  await openDemo(page);
  await zone(page, "side");
  await page.getByRole("tab", { name: "AI" }).click();
  await page.getByTestId("ai-improve-all").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Groq (основной провайдер не ответил)");
  await expect(dialog).toContainText("Нет в ваших данных: 70%");
  const checks = dialog.getByTestId("ai-change-check");
  await expect(checks.nth(0)).toBeChecked();
  await expect(checks.nth(1)).not.toBeChecked();
  await expect(dialog).toContainText("Звучит шаблонно: «ключевая роль»");
  await expect(checks.nth(2)).not.toBeChecked();
  await page.getByTestId("ai-apply").click();
  await zone(page, "sheet");
  await expect(sheet(page)).toContainText("веду сделку от первого звонка до договора");
  await expect(sheet(page)).not.toContainText("70%");
  await expect(sheet(page)).not.toContainText("Играла ключевую роль");
  expect(sentProvider).toBe("auto");
  await page.getByTestId("undo").click();
  await expect(sheet(page)).not.toContainText("веду сделку от первого звонка до договора");
});

test("ошибка AI показывает понятное сообщение и кнопку «Повторить»", async ({ page }) => {
  await page.route("**/api/ai/improve", (r) => ok(r, { error: "ai-unavailable", message: "AI сейчас недоступен: ни Gemini, ни Groq не ответили." }, 503));
  await openDemo(page);
  await zone(page, "side");
  await page.getByRole("tab", { name: "AI" }).click();
  await page.getByTestId("ai-improve-all").click();
  await expect(page.getByText("AI сейчас недоступен: ни Gemini, ни Groq не ответили.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Повторить", exact: true })).toBeVisible();
});

test("перевод создаёт новую версию, исходная не меняется", async ({ page }) => {
  await page.route("**/api/ai/translate", (r) =>
    ok(r, { provider: "gemini", changes: [{ path: "personal.title", before: "Менеджер по продажам B2B", after: "B2B Sales Manager", reason: "перевод" }] }),
  );
  await openDemo(page);
  await zone(page, "side");
  await page.getByRole("tab", { name: "AI" }).click();
  await page.getByTestId("ai-translate").click();
  await page.getByTestId("ai-apply").click();
  await expect(page.getByTestId("version-menu")).toHaveText(/English/);
  await zone(page, "sheet");
  await expect(sheet(page)).toContainText("B2B Sales Manager");
  await page.getByTestId("version-menu").click();
  await page.getByRole("menuitemradio").filter({ hasNotText: "English" }).click();
  await expect(sheet(page)).toContainText("Менеджер по продажам B2B");
});

test("сопроводительное письмо пишется по вакансии и копируется", async ({ page }) => {
  await page.route("**/api/ai/cover-letter", (r) => ok(r, { letter: "Здравствуйте!\n\nПять лет я продаю B2B-оборудование…", warnings: [], provider: "gemini" }));
  await openDemo(page);
  await zone(page, "side");
  await page.getByRole("tab", { name: "AI" }).click();
  await page.getByTestId("cover-letter-open").click();
  await page.getByTestId("cover-vacancy").fill(VACANCY);
  await page.getByTestId("cover-generate").click();
  await expect(page.getByTestId("cover-letter")).toHaveValue(/Пять лет я продаю/);
});

test("анализ вакансии: процент, списки, подсветка на листе, не попадает в печать", async ({ page }) => {
  await page.route("**/api/ai/analyze-vacancy", (r) => ok(r, ANALYSIS));
  await openDemo(page);
  await zone(page, "side");
  await page.getByRole("tab", { name: "Вакансия" }).click();
  await page.getByTestId("vacancy-text").fill(VACANCY);
  await page.getByTestId("vacancy-analyze").click();
  await expect(page.getByRole("img", { name: "Совпадение 62%" })).toBeVisible();
  await expect(page.getByTestId("req-matched")).toContainText("Опыт в amoCRM");
  await expect(page.getByTestId("req-missing")).toContainText("Bitrix24");
  await expect(page.getByTestId("vacancy-result")).toContainText("ключевые клиенты");

  await zone(page, "sheet");
  const marks = sheet(page).locator("mark.r-hl-match");
  await expect(marks).toHaveCount(2);
  await expect(marks.first()).toHaveText(/amoCRM|Увеличила выручку направления на 34%/);
  // highlights are an editor aid — print shows a clean sheet
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".print-page mark")).toHaveCount(0);
  await page.emulateMedia({ media: "screen" });

  // the analysis survives a reload
  await page.reload();
  await zone(page, "sheet");
  await expect(sheet(page).locator("mark.r-hl-match")).toHaveCount(2);
});

test("адаптация под вакансию создаёт версию «Под вакансию»", async ({ page }) => {
  await page.route("**/api/ai/analyze-vacancy", (r) => ok(r, ANALYSIS));
  let missingSent: string[] = [];
  await page.route("**/api/ai/adapt", (route) => {
    missingSent = route.request().postDataJSON().missing;
    return ok(route, { provider: "gemini", changes: [{ path: "sections.0.items.0.duties.1", before: "Ведение 40 ключевых клиентов", after: "Работа с 40 ключевыми клиентами", reason: "Язык вакансии" }] });
  });
  await openDemo(page);
  await zone(page, "side");
  await page.getByRole("tab", { name: "Вакансия" }).click();
  await page.getByTestId("vacancy-text").fill(VACANCY);
  await page.getByTestId("vacancy-analyze").click();
  await page.getByTestId("vacancy-adapt").click();
  await page.getByTestId("ai-apply").click();
  await expect(page.getByTestId("version-menu")).toHaveText(/Под вакансию/);
  expect(missingSent).toEqual(["Bitrix24"]);
});

test("тренажёр: согласие, отправка без личных данных, ссылки и QR-код", async ({ page }) => {
  await page.route("**/api/ai/analyze-vacancy", (r) => ok(r, ANALYSIS));
  let body: Record<string, unknown> = {};
  await page.route("**/api/trainer/handoff", (route) => {
    body = route.request().postDataJSON();
    return ok(route, { code: "abc12345", webUrl: "https://navyk-orcin.vercel.app/s/abc12345", telegramUrl: "https://t.me/navyk_bot?start=i_abc12345", expiresAt: "2026-12-30T00:00:00Z" }, 201);
  });
  await openDemo(page);
  await zone(page, "side");
  await page.getByRole("tab", { name: "Вакансия" }).click();
  await page.getByTestId("vacancy-text").fill(VACANCY);
  await page.getByTestId("vacancy-analyze").click();
  await page.getByTestId("trainer-open").click();
  await expect(page.getByTestId("trainer-consent")).toContainText("Навыки для тренировки: Bitrix24");
  await page.getByTestId("trainer-send").click();
  await expect(page.getByTestId("trainer-web")).toHaveAttribute("href", "https://navyk-orcin.vercel.app/s/abc12345");
  await expect(page.getByTestId("trainer-telegram")).toHaveAttribute("href", /t\.me/);
  await expect(page.getByAltText("QR-код ссылки на тренировку")).toBeVisible();
  expect(body).toMatchObject({ position: "Менеджер по ключевым клиентам", matchPercent: 62, missingSkills: ["Bitrix24"] });
  expect(JSON.stringify(body)).not.toContain("Каримова");
});
