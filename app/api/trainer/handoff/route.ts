import { HandoffInput, NavykError, createHandoff } from "@/lib/integrations/navyk";
import { clientKey, rateLimited } from "@/lib/ai/http";

// Browser → (this server, holds the key) → Navyk. SPEC §8.
export const maxDuration = 30;
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  if (rateLimited(`trainer:${clientKey(req)}`, 10))
    return json({ error: "rate-limited", message: "Слишком много запросов. Повторите через минуту." }, 429);
  const parsed = HandoffInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid", message: "Нужны должность и хотя бы один недостающий навык." }, 400);
  try {
    return json(await createHandoff(parsed.data), 201);
  } catch (e) {
    if (e instanceof NavykError) return json({ error: "trainer", message: e.message }, e.status);
    return json({ error: "internal", message: "Не удалось связаться с тренажёром." }, 500);
  }
}
