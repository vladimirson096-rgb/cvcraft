import { defaultProviders } from "@/lib/ai/router";

/** Which AI providers and integrations are configured. Never reveals key values. */
export async function GET() {
  const p = defaultProviders();
  const state = (x: { configured: boolean; model: string }) => ({ status: x.configured ? "configured" : "missing", model: x.model });
  return Response.json(
    {
      ai: { primary: process.env.AI_PRIMARY_PROVIDER === "groq" ? "groq" : "gemini", gemini: state(p.gemini), groq: state(p.groq) },
      trainer: { configured: Boolean(process.env.NAVYK_API_URL && process.env.NAVYK_API_KEY) },
      publishing: { configured: Boolean(process.env.DATABASE_URL && process.env.BLOB_READ_WRITE_TOKEN) },
    },
    { headers: { "cache-control": "no-store" } },
  );
}
