import { expect, test } from "@playwright/test";
import { demoResume } from "../../lib/demo/resume";

// Шаг 8: серверный AI-слой. Тесты идут без ключей — проверяем контракт и понятные ошибки.
test.describe("AI API", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "API не зависит от размера экрана"));

  const resume = { personal: demoResume.personal, summary: demoResume.summary, sections: demoResume.sections, locale: "ru" };

  test("health сообщает статус провайдеров и не раскрывает ключи", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    const data = await res.json();
    expect(data.ai.gemini.model).toBe(process.env.GEMINI_MODEL || "gemini-4-hydrogen");
    expect(data.ai.groq.model).toBe(process.env.GROQ_MODEL || "openai/gpt-oss-120b");
    expect(JSON.stringify(data)).not.toMatch(/AIza|gsk_/);
  });

  test("неверное тело запроса — 400 с понятным сообщением", async ({ request }) => {
    const res = await request.post("/api/ai/improve", { data: { mode: "improve" } });
    expect(res.status()).toBe(400);
    expect((await res.json()).message).toBe("Неверные данные запроса.");
    const short = await request.post("/api/ai/analyze-vacancy", { data: { resume, vacancyText: "мало" } });
    expect(short.status()).toBe(400);
  });

  test("без ключей AI отвечает 503 и пробует оба провайдера", async ({ request }) => {
    test.skip(Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY), "ключи заданы — это live-окружение");
    const res = await request.post("/api/ai/improve", { data: { resume, mode: "fix" }, headers: { "x-ai-provider": "groq" } });
    expect(res.status()).toBe(503);
    const data = await res.json();
    expect(data.error).toBe("ai-unavailable");
    expect(data.attempts).toEqual(["groq", "gemini"]);
  });

  test("слишком большой запрос отклоняется", async ({ request }) => {
    const res = await request.post("/api/ai/parse-resume", { data: { text: "а".repeat(250_000) } });
    expect(res.status()).toBe(413);
  });
});
