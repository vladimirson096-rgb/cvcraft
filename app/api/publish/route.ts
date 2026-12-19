import { getStore, hashToken, newToken, slugify } from "@/lib/publish/store";
import { PDF_PLACEHOLDER, PublishBody, json, sanitizeSiteHtml } from "@/lib/publish/http";
import { clientKey, rateLimited } from "@/lib/ai/http";

// POST /api/publish — publish a new portfolio. Returns the owner token once (SPEC §7).
export const maxDuration = 30;

export async function POST(req: Request) {
  if (rateLimited(`publish:${clientKey(req)}`, 5))
    return json({ error: "rate-limited", message: "Слишком много публикаций подряд. Повторите через минуту." }, 429);
  const store = getStore();
  if (!store)
    return json(
      { error: "not-configured", message: "Публикация не настроена на сервере: нужны DATABASE_URL и BLOB_READ_WRITE_TOKEN." },
      503,
    );
  const parsed = PublishBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid", message: "Неверные данные сайта." }, 400);
  let slug = slugify(parsed.data.name);
  for (let i = 0; i < 3 && (await store.get(slug)); i++) slug = slugify(parsed.data.name);
  const token = newToken();
  const html = sanitizeSiteHtml(parsed.data.html).replaceAll(PDF_PLACEHOLDER, `/p/${slug}/resume.pdf`);
  await store.save({
    slug,
    ownerHash: hashToken(token),
    html,
    pdf: parsed.data.pdfBase64 ? Buffer.from(parsed.data.pdfBase64, "base64") : undefined,
  });
  return json({ slug, ownerToken: token, url: `/p/${slug}` }, 201);
}
