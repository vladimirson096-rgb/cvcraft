import "server-only";

// LLM providers behind one interface (SPEC §5.1). Keys and models come from .env only.

export type ProviderId = "gemini" | "groq";

export type ChatRequest = { system: string; user: string; temperature?: number; signal?: AbortSignal };

export interface LLMProvider {
  id: ProviderId;
  model: string;
  configured: boolean;
  /** Returns raw text that should be a JSON object. */
  completeJSON(req: ChatRequest): Promise<string>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly provider: ProviderId,
    readonly status?: number,
    readonly retryable = true,
  ) {
    super(message);
  }
}

/** Errors that should move the request to the other provider. */
export function isRetryable(e: unknown) {
  if (e instanceof ProviderError) return e.retryable;
  // network failures, aborts/timeouts
  return e instanceof TypeError || (e instanceof DOMException && (e.name === "AbortError" || e.name === "TimeoutError"));
}

function statusRetryable(status: number) {
  // 400/401/403 mean a bad request or key — still worth trying the other provider,
  // 429 and 5xx are classic transient errors.
  return status === 429 || status >= 500 || status === 401 || status === 403 || status === 404;
}

export function geminiProvider(env = process.env): LLMProvider {
  const key = env.GEMINI_API_KEY ?? "";
  const model = env.GEMINI_MODEL || "gemini-4-hydrogen";
  return {
    id: "gemini",
    model,
    configured: Boolean(key),
    async completeJSON({ system, user, temperature = 0.3, signal }) {
      if (!key) throw new ProviderError("GEMINI_API_KEY is not set", "gemini", undefined, true);
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { temperature, responseMimeType: "application/json" },
        }),
        signal,
      });
      if (!res.ok) throw new ProviderError(`Gemini HTTP ${res.status}`, "gemini", res.status, statusRetryable(res.status));
      const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[] };
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      if (!text) throw new ProviderError(`Gemini returned no text (${data.candidates?.[0]?.finishReason ?? "no candidates"})`, "gemini");
      return text;
    },
  };
}

export function groqProvider(env = process.env): LLMProvider {
  const key = env.GROQ_API_KEY ?? "";
  const model = env.GROQ_MODEL || "openai/gpt-oss-120b";
  return {
    id: "groq",
    model,
    configured: Boolean(key),
    async completeJSON({ system, user, temperature = 0.3, signal }) {
      if (!key) throw new ProviderError("GROQ_API_KEY is not set", "groq", undefined, true);
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          temperature,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
        signal,
      });
      if (!res.ok) throw new ProviderError(`Groq HTTP ${res.status}`, "groq", res.status, statusRetryable(res.status));
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const text = data.choices?.[0]?.message?.content ?? "";
      if (!text) throw new ProviderError("Groq returned no text", "groq");
      return text;
    },
  };
}
