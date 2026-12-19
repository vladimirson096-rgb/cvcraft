import "server-only";
import { z, type ZodType } from "zod";
import { AIOutputError, AIUnavailableError, type Preference } from "./router";

// Shared plumbing for AI Route Handlers: size limit, rate limit, validation, error mapping.

const MAX_BODY = 200 * 1024;
const WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

/** Sliding-window limiter, per instance (SPEC §9). Good enough without a shared store. */
export function rateLimited(key: string, limit = Number(process.env.RATE_LIMIT_AI_PER_MIN || 20), now = Date.now()) {
  const list = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= limit) {
    hits.set(key, list);
    return Math.ceil((WINDOW_MS - (now - list[0])) / 1000);
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return 0;
}

export function clientKey(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

export function preferenceOf(req: Request): Preference {
  const p = req.headers.get("x-ai-provider");
  return p === "gemini" || p === "groq" ? p : "auto";
}

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });

/** Wraps a handler: limits, parses the body with `schema`, maps errors to clear messages. */
export function aiRoute<I>(schema: ZodType<I>, run: (input: I, req: Request) => Promise<unknown>) {
  return async (req: Request) => {
    const len = Number(req.headers.get("content-length") || 0);
    if (len > MAX_BODY) return json({ error: "too-large", message: "Слишком большой запрос: сократите текст до 200 КБ." }, 413);
    const wait = rateLimited(clientKey(req));
    if (wait) return json({ error: "rate-limited", message: `Слишком много запросов. Повторите через ${wait} с.` }, 429, { "retry-after": String(wait) });

    let body: unknown;
    try {
      const raw = await req.text();
      if (raw.length > MAX_BODY) return json({ error: "too-large", message: "Слишком большой запрос: сократите текст до 200 КБ." }, 413);
      body = JSON.parse(raw);
    } catch {
      return json({ error: "bad-json", message: "Тело запроса должно быть JSON." }, 400);
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) return json({ error: "invalid", message: "Неверные данные запроса.", issues: z.treeifyError(parsed.error) }, 400);

    try {
      return json(await run(parsed.data, req));
    } catch (e) {
      if (e instanceof AIUnavailableError)
        return json(
          { error: "ai-unavailable", message: "AI сейчас недоступен: ни Gemini, ни Groq не ответили. Попробуйте через минуту.", attempts: e.attempts.map((a) => a.provider) },
          503,
        );
      if (e instanceof AIOutputError) return json({ error: "ai-output", message: "AI вернул некорректный ответ. Повторите запрос." }, 502);
      console.error("[ai]", e instanceof Error ? e.message : e);
      return json({ error: "internal", message: "Сервер не смог обработать запрос. Повторите его через минуту; если ошибка повторится, напишите администратору." }, 500);
    }
  };
}
