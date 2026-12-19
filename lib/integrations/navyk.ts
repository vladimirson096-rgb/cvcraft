import "server-only";
import { z } from "zod";

// Navyk trainer intake (repo vladimirson096-rgb/navyk, src/app/api/v1/intake/route.ts).
// POST {NAVYK_API_URL}/api/v1/intake, Authorization: Bearer <one of Navyk's INTAKE_API_KEYS>
// → 201 { code, web_url, telegram_url | null, expires_at }

export const HandoffInput = z.object({
  position: z.string().trim().min(2).max(200),
  matchPercent: z.number().min(0).max(100),
  missingSkills: z.array(z.string().trim().min(1).max(100)).min(1).max(20),
  vacancyText: z.string().trim().max(20_000).default(""),
  locale: z.enum(["ru", "en", "uz"]).default("ru"),
});
export type HandoffInput = z.infer<typeof HandoffInput>;

const IntakeResponse = z.object({ code: z.string(), web_url: z.string().url(), telegram_url: z.string().url().nullable().optional(), expires_at: z.string() });
export type Handoff = { code: string; webUrl: string; telegramUrl: string | null; expiresAt: string };

export class NavykError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export function navykConfigured(env = process.env) {
  return Boolean(env.NAVYK_API_URL && env.NAVYK_API_KEY);
}

/** Only what Navyk needs — no name, contacts or resume text leave the app. */
export function toIntakePayload(input: HandoffInput) {
  return {
    position: input.position,
    match_percent: Math.round(input.matchPercent),
    missing_skills: input.missingSkills.slice(0, 20).map((s) => s.slice(0, 100)),
    vacancy_description: input.vacancyText ? input.vacancyText.slice(0, 8000) : undefined,
    locale: input.locale === "uz" ? "uz" : "ru", // Navyk speaks ru and uz
  };
}

export async function createHandoff(input: HandoffInput, env = process.env, fetchImpl: typeof fetch = fetch): Promise<Handoff> {
  if (!navykConfigured(env)) throw new NavykError("Тренажёр не подключён: задайте NAVYK_API_URL и NAVYK_API_KEY.", 503);
  const res = await fetchImpl(`${env.NAVYK_API_URL!.replace(/\/$/, "")}/api/v1/intake`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.NAVYK_API_KEY}` },
    body: JSON.stringify(toIntakePayload(input)),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => {
    throw new NavykError("Тренажёр Navyk не отвечает. Попробуйте позже.", 502);
  });
  if (res.status === 401) throw new NavykError("Тренажёр отклонил ключ доступа. Проверьте NAVYK_API_KEY.", 502);
  if (res.status === 422) throw new NavykError("Тренажёр не принял данные вакансии.", 502);
  if (!res.ok) throw new NavykError(`Тренажёр Navyk ответил ошибкой ${res.status}.`, 502);
  const data = IntakeResponse.safeParse(await res.json().catch(() => null));
  if (!data.success) throw new NavykError("Тренажёр вернул неожиданный ответ.", 502);
  return { code: data.data.code, webUrl: data.data.web_url, telegramUrl: data.data.telegram_url ?? null, expiresAt: data.data.expires_at };
}
