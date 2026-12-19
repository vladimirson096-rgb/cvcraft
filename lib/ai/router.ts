import "server-only";
import type { ZodType } from "zod";
import { ProviderError, geminiProvider, groqProvider, isRetryable, type LLMProvider, type ProviderId } from "./providers";

// Provider routing with automatic fallback (SPEC §5.1).

export type Preference = "auto" | ProviderId;
export type AIResult<T> = { data: T; provider: ProviderId; model: string; fallback: boolean };

export class AIUnavailableError extends Error {
  constructor(readonly attempts: { provider: ProviderId; error: string }[]) {
    super("All AI providers failed");
  }
}

export class AIOutputError extends Error {}

export function defaultProviders(env = process.env) {
  return { gemini: geminiProvider(env), groq: groqProvider(env) };
}

export function providerOrder(pref: Preference, primary: ProviderId): ProviderId[] {
  const first = pref === "auto" ? primary : pref;
  return [first, first === "gemini" ? "groq" : "gemini"];
}

/** Extract the first JSON object from model text (models sometimes wrap it in ```json fences). */
export function parseJSON(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return JSON.parse(t);
  } catch {
    const start = t.indexOf("{");
    const end = t.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(t.slice(start, end + 1));
    throw new AIOutputError("Model output is not JSON");
  }
}

/**
 * Ask for a JSON object matching `schema`. Tries the preferred provider, falls back to the other
 * on transient errors; an output that fails validation is retried once with the validation error.
 */
export async function callAI<T>(
  req: { system: string; user: string; schema: ZodType<T>; temperature?: number },
  opts: { preference?: Preference; strict?: boolean; providers?: Record<ProviderId, LLMProvider>; timeoutMs?: number; primary?: ProviderId } = {},
): Promise<AIResult<T>> {
  const providers = opts.providers ?? defaultProviders();
  const primary = opts.primary ?? ((process.env.AI_PRIMARY_PROVIDER as ProviderId) === "groq" ? "groq" : "gemini");
  const timeoutMs = opts.timeoutMs ?? Number(process.env.AI_TIMEOUT_MS || 30_000);
  const order = providerOrder(opts.preference ?? "auto", primary).slice(0, opts.strict ? 1 : 2);
  const attempts: { provider: ProviderId; error: string }[] = [];

  for (const id of order) {
    const p = providers[id];
    try {
      const data = await askValidated(p, req, timeoutMs);
      return { data, provider: id, model: p.model, fallback: id !== order[0] };
    } catch (e) {
      attempts.push({ provider: id, error: e instanceof Error ? e.message : String(e) });
      if (!(isRetryable(e) || e instanceof AIOutputError)) throw e;
    }
  }
  throw new AIUnavailableError(attempts);
}

async function askValidated<T>(p: LLMProvider, req: { system: string; user: string; schema: ZodType<T>; temperature?: number }, timeoutMs: number): Promise<T> {
  if (!p.configured) throw new ProviderError(`${p.id} is not configured`, p.id);
  let user = req.user;
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await p.completeJSON({ system: req.system, user, temperature: req.temperature, signal: AbortSignal.timeout(timeoutMs) });
    let parsed: unknown;
    try {
      parsed = parseJSON(text);
    } catch {
      user = `${req.user}\n\nПредыдущий ответ не был корректным JSON. Верни только JSON-объект.`;
      continue;
    }
    const result = req.schema.safeParse(parsed);
    if (result.success) return result.data;
    user = `${req.user}\n\nПредыдущий ответ не прошёл проверку схемы: ${result.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ")}. Исправь и верни только JSON.`;
  }
  throw new AIOutputError(`${p.id} returned invalid output twice`);
}
