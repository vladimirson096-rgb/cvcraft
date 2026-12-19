import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { callAI, AIUnavailableError, parseJSON, providerOrder } from "@/lib/ai/router";
import { ProviderError, type LLMProvider } from "@/lib/ai/providers";
import { extractEntities, guardChanges, newEntities } from "@/lib/ai/guard";
import { matchScore, quoteSimilarity, verifyEvidence } from "@/lib/ai/score";
import { corpus, flattenText } from "@/lib/ai/fields";
import { rateLimited } from "@/lib/ai/http";
import { demoResume } from "@/lib/demo/resume";

const fake = (id: "gemini" | "groq", impl: () => Promise<string>, configured = true): LLMProvider => ({ id, model: `${id}-model`, configured, completeJSON: vi.fn(impl) });
const Schema = z.object({ ok: z.boolean() });
const req = { system: "s", user: "u", schema: Schema };

describe("router", () => {
  it("orders providers by preference", () => {
    expect(providerOrder("auto", "gemini")).toEqual(["gemini", "groq"]);
    expect(providerOrder("groq", "gemini")).toEqual(["groq", "gemini"]);
  });

  it("uses the primary provider when it works", async () => {
    const providers = { gemini: fake("gemini", async () => '{"ok":true}'), groq: fake("groq", async () => '{"ok":false}') };
    const r = await callAI(req, { providers, primary: "gemini" });
    expect(r).toMatchObject({ provider: "gemini", fallback: false, data: { ok: true } });
    expect(providers.groq.completeJSON).not.toHaveBeenCalled();
  });

  it("falls back to Groq on 429 / 5xx / timeout and reports it", async () => {
    for (const err of [new ProviderError("429", "gemini", 429), new ProviderError("503", "gemini", 503), new DOMException("t", "TimeoutError")]) {
      const providers = { gemini: fake("gemini", async () => Promise.reject(err)), groq: fake("groq", async () => '{"ok":true}') };
      const r = await callAI(req, { providers, primary: "gemini" });
      expect(r).toMatchObject({ provider: "groq", fallback: true });
    }
  });

  it("falls back when the primary key is missing", async () => {
    const providers = { gemini: fake("gemini", async () => '{"ok":true}', false), groq: fake("groq", async () => '{"ok":true}') };
    expect((await callAI(req, { providers, primary: "gemini" })).provider).toBe("groq");
  });

  it("honours manual choice and strict mode", async () => {
    const providers = { gemini: fake("gemini", async () => '{"ok":true}'), groq: fake("groq", async () => Promise.reject(new ProviderError("down", "groq", 503))) };
    await expect(callAI(req, { providers, preference: "groq", strict: true })).rejects.toBeInstanceOf(AIUnavailableError);
    expect((await callAI(req, { providers, preference: "groq" })).provider).toBe("gemini");
  });

  it("retries once with the validation error, then moves on", async () => {
    let n = 0;
    const providers = { gemini: fake("gemini", async () => (n++ === 0 ? '{"ok":"yes"}' : '{"ok":true}')), groq: fake("groq", async () => '{"ok":true}') };
    const r = await callAI(req, { providers, primary: "gemini" });
    expect(r.provider).toBe("gemini");
    expect(providers.gemini.completeJSON).toHaveBeenCalledTimes(2);
  });

  it("throws AIUnavailableError when both fail", async () => {
    const down = async () => Promise.reject(new ProviderError("x", "gemini", 500));
    await expect(callAI(req, { providers: { gemini: fake("gemini", down), groq: fake("groq", down) } })).rejects.toBeInstanceOf(AIUnavailableError);
  });

  it("parses fenced JSON", () => {
    expect(parseJSON('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseJSON('Вот ответ: {"a":2} конец')).toEqual({ a: 2 });
  });
});

describe("guard", () => {
  const source = corpus(demoResume);
  it("extracts numbers, latin names and proper names", () => {
    const e = extractEntities("Увеличила продажи на 50% в Bitrix24 для компании Артель");
    expect(e).toEqual(expect.arrayContaining(["50%", "Bitrix24", "Артель"]));
  });
  it("passes a rewrite that keeps facts", () => {
    expect(newEntities("Увеличила выручку направления на 34% за 2024 год, работая в amoCRM", source)).toEqual([]);
  });
  it("flags an invented number, tool and company", () => {
    expect(newEntities("Перевыполнила план на 50% и внедрила Bitrix24 в компании Артель", source)).toEqual(expect.arrayContaining(["50%", "Bitrix24", "Артель"]));
  });
  it("marks only the changes with new facts", () => {
    const out = guardChanges(
      [
        { path: "a", before: "", after: "Вела переговоры с ключевыми клиентами", reason: "" },
        { path: "b", before: "", after: "Сократила цикл сделки на 70%", reason: "" },
      ],
      source,
    );
    expect(out[0].flagged).toBeUndefined();
    expect(out[1]).toMatchObject({ flagged: "new-entity", newEntities: ["70%"] });
  });
});

describe("score", () => {
  it("weights must-haves double", () => {
    expect(matchScore([{ kind: "must", status: "matched" }, { kind: "nice", status: "missing" }])).toBe(67);
    expect(matchScore([{ kind: "must", status: "partial" }])).toBe(50);
    expect(matchScore([])).toBe(0);
  });
  it("drops evidence that is not in the resume", () => {
    const reqs = verifyEvidence(demoResume, [
      { id: "r1", text: "amoCRM", kind: "must", category: "skill", status: "matched", evidence: [{ path: "sections.2.items.2.name", quote: "amoCRM" }] },
      { id: "r2", text: "Bitrix24", kind: "must", category: "skill", status: "matched", evidence: [{ path: "sections.2.items.2.name", quote: "Bitrix24" }] },
    ]);
    expect(reqs[0].status).toBe("matched");
    expect(reqs[1]).toMatchObject({ status: "missing", evidence: [] });
  });
  it("tolerates small wording differences in quotes", () => {
    expect(quoteSimilarity("провела более 400 переговоров", "Провела более 400 переговоров с ключевыми клиентами")).toBe(1);
  });
});

describe("fields", () => {
  it("exposes text fields by path but never contacts", () => {
    const f = flattenText(demoResume);
    expect(f.find((x) => x.path === "sections.0.items.0.achievements.0")?.text).toContain("34%");
    expect(f.some((x) => x.path.startsWith("personal.email"))).toBe(false);
    expect(f.some((x) => x.path.endsWith(".id"))).toBe(false);
  });
});

describe("rate limit", () => {
  it("blocks after the limit within a minute", () => {
    const t = 1_000_000;
    for (let i = 0; i < 3; i++) expect(rateLimited("ip-test", 3, t + i)).toBe(0);
    expect(rateLimited("ip-test", 3, t + 10)).toBeGreaterThan(0);
    expect(rateLimited("ip-test", 3, t + 61_000)).toBe(0);
  });
});

describe("style", async () => {
  const { styleIssues, STYLE_RULES } = await import("@/lib/ai/style");
  const P = await import("@/lib/ai/prompts");
  it("finds resume and cover-letter stock phrases", () => {
    expect(styleIssues("Играла ключевую роль в динамично развивающейся компании, что подчёркивает мою ответственность")).toEqual(
      expect.arrayContaining(["«ключевая роль»", "«динамично развивающаяся»", "хвост «…, что подчёркивает…»"]),
    );
    expect(styleIssues("С большим интересом ознакомилась с вашей вакансией. Буду рада возможности внести вклад в развитие компании!")).toEqual(
      expect.arrayContaining(["шаблонное начало письма", "шаблонная концовка письма", "«внести вклад в развитие»"]),
    );
    expect(styleIssues("Spearheaded a results-driven, seamless rollout")).toEqual(expect.arrayContaining(["англ. штамп резюме", "англ. AI-штамп"]));
  });
  it("leaves domain terms and plain sentences alone", () => {
    expect(styleIssues("Вела 40 ключевых клиентов, подобрала ключевые слова для объявлений")).toEqual([]);
    expect(styleIssues("Увеличила выручку направления на 34% за 2024 год")).toEqual([]);
    expect(styleIssues("Не только продавала, но и обучала новых менеджеров")).toEqual([]);
    expect(styleIssues("Это не просто CRM, а основа всех продаж")).toEqual(["«не просто X, а Y»"]);
  });
  it("puts the style rules into the prompts that write text, not into the spell-check", () => {
    expect(P.improvePrompt("improve", undefined, "ru")).toContain(STYLE_RULES);
    expect(P.improvePrompt("fix", undefined, "ru")).not.toContain(STYLE_RULES);
    expect(P.coverLetterPrompt("business", "medium")).toContain("Позвольте представиться");
    expect(P.adaptPrompt()).toContain(STYLE_RULES);
  });
});
