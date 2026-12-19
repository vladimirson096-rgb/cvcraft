import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";

// Шаг 12: векторный PDF под каждый шаблон, редактируемый DOCX, импорт из файла.
test.describe("экспорт и импорт", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "файлы одинаковы на любом экране"));

  async function openDemo(page: Page) {
    await page.goto("/dashboard");
    await page.getByTestId("create-demo").first().click();
    await page.waitForURL(/\/editor\/.+/);
    await expect(page.getByTestId("editor")).toBeVisible();
  }
  async function exportFile(page: Page, kind: "pdf" | "docx") {
    await page.getByTestId("export-menu").click();
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), page.getByTestId(`export-${kind}`).click()]);
    return { name: dl.suggestedFilename(), data: await readFile((await dl.path())!) };
  }

  // the template's own fonts must be embedded — a silent fallback to system fonts is a bug
  const FONT: Record<string, string> = { classic: "PTSerif", minimal: "Inter", corporate: "IBMPlexSans", creative: "Unbounded", tech: "IBMPlexMono" };
  for (const tpl of ["classic", "minimal", "corporate", "creative", "tech"]) {
    test(`PDF «${tpl}»: A4, выделяемая кириллица, без скриншотов`, async ({ page }) => {
      test.setTimeout(90_000);
      await openDemo(page);
      await page.getByTestId("open-templates").click();
      await page.getByTestId(`template-${tpl}`).click();
      const { name, data } = await exportFile(page, "pdf");
      expect(name).toBe("Дилноза_Каримова_Менеджер_по_продажам_B2B.pdf");
      const pdf = await getDocumentProxy(new Uint8Array(data));
      expect(pdf.numPages).toBe(1);
      const p1 = await pdf.getPage(1);
      const [, , w, h] = p1.view;
      expect(Math.round(w)).toBe(595);
      expect(Math.round(h)).toBe(842);
      const { text } = await extractText(pdf, { mergePages: true });
      for (const s of ["Дилноза Каримова", "Опыт работы", "Увеличила выручку", "amoCRM"]) expect(text).toContain(s);
      // vector text, not one big image: plenty of text items on the page
      expect((await p1.getTextContent()).items.length).toBeGreaterThan(30);
      const raw = data.toString("latin1");
      expect(raw).toContain(FONT[tpl]);
      expect(raw).not.toContain("LiberationSans");
    });
  }

  test("PDF переносит длинное резюме на две страницы", async ({ page }) => {
    test.setTimeout(90_000);
    await openDemo(page);
    await page.getByTestId("step").filter({ hasText: "Опыт работы" }).click();
    await page.getByTestId("item-toggle").first().click();
    await page.getByLabel("Достижения", { exact: true }).fill(Array.from({ length: 40 }, (_, i) => `Достижение ${i + 1}: рост продаж в регионе`).join("\n"));
    await expect(page.getByTestId("sheet-page")).toHaveCount(2);
    const { data } = await exportFile(page, "pdf");
    const pdf = await getDocumentProxy(new Uint8Array(data));
    expect(pdf.numPages).toBe(2);
    const { text } = await extractText(pdf, { mergePages: false });
    expect(text[1]).toContain("Достижение 40");
  });

  test("DOCX открывается и содержит все разделы", async ({ page }) => {
    await openDemo(page);
    await page.getByTestId("open-templates").click();
    await page.getByTestId("template-corporate").click();
    const { name, data } = await exportFile(page, "docx");
    expect(name.endsWith(".docx")).toBe(true);
    const { value } = await mammoth.extractRawText({ buffer: data });
    for (const s of ["Дилноза Каримова", "Опыт работы", "Образование", "amoCRM", "Узбекский — родной"]) expect(value).toContain(s);
  });

  test("импорт DOCX: текст извлекается, AI раскладывает, проверка, новый проект", async ({ page }) => {
    // a real DOCX made by our own exporter
    await openDemo(page);
    const { data } = await exportFile(page, "docx");
    let sentText = "";
    await page.route("**/api/ai/parse-resume", async (route) => {
      sentText = route.request().postDataJSON().text;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          provider: "gemini",
          parsed: {
            personal: { fullName: "Дилноза Каримова", title: "Менеджер по продажам B2B", email: "d.karimova@example.com" },
            summary: "Пять лет в B2B-продажах.",
            experience: [{ company: "ТехноСнаб", position: "Ведущий менеджер", start: "2022-03", end: "present", duties: ["Продажи"], achievements: [] }],
            education: [],
            courses: [],
            certificates: [],
            skills: ["Переговоры", "amoCRM"],
            languages: [{ name: "Русский", level: "C2" }],
            projects: [],
            confidence: 0.9,
          },
        }),
      });
    });
    await page.goto("/dashboard");
    await page.getByTestId("import-resume").click();
    await page.getByTestId("import-input").setInputFiles({ name: "resume.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: data });
    await expect(page.getByTestId("import-review")).toContainText("Дилноза Каримова");
    await expect(page.getByTestId("import-review")).toContainText("Опыт работы");
    expect(sentText).toContain("ТехноСнаб");
    await page.getByTestId("import-confirm").click();
    await page.waitForURL(/\/editor\/.+/);
    await expect(page.getByTestId("sheet-page").first()).toContainText("Ведущий менеджер");
  });

  test("вакансия загружается из файла", async ({ page }) => {
    await openDemo(page);
    const { data } = await exportFile(page, "docx");
    await page.getByRole("tab", { name: "Вакансия" }).click();
    await page.getByTestId("vacancy-file").setInputFiles({ name: "vacancy.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: data });
    await expect(page.getByTestId("vacancy-text")).toHaveValue(/Дилноза Каримова/);
  });
});
