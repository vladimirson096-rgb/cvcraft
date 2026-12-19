import { describe, expect, it, vi } from "vitest";
import { createHandoff, toIntakePayload, NavykError } from "@/lib/integrations/navyk";

const env = { NAVYK_API_URL: "https://navyk.test/", NAVYK_API_KEY: "k1" } as unknown as NodeJS.ProcessEnv;
const input = { position: "Менеджер", matchPercent: 61.6, missingSkills: ["Bitrix24"], vacancyText: "x".repeat(9000), locale: "en" as const };

describe("navyk intake", () => {
  it("maps to Navyk's /api/v1/intake contract", () => {
    const p = toIntakePayload(input);
    expect(p).toMatchObject({ position: "Менеджер", match_percent: 62, missing_skills: ["Bitrix24"], locale: "ru" });
    expect(p.vacancy_description!.length).toBe(8000);
    expect(p).not.toHaveProperty("candidate_name");
  });
  it("calls the endpoint with the bearer key and maps the answer", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ code: "c1", web_url: "https://navyk.test/s/c1", telegram_url: null, expires_at: "2026-12-30T00:00:00Z" }), { status: 201 }));
    const r = await createHandoff(input, env, fetchImpl as unknown as typeof fetch);
    expect(r).toEqual({ code: "c1", webUrl: "https://navyk.test/s/c1", telegramUrl: null, expiresAt: "2026-12-30T00:00:00Z" });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://navyk.test/api/v1/intake");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer k1");
  });
  it("explains a rejected key", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 401 }));
    await expect(createHandoff(input, env, fetchImpl as unknown as typeof fetch)).rejects.toBeInstanceOf(NavykError);
  });
  it("refuses without configuration", async () => {
    await expect(createHandoff(input, {} as NodeJS.ProcessEnv)).rejects.toThrow("Тренажёр не подключён");
  });
});
