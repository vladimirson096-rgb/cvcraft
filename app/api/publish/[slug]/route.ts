import { getStore, hashToken } from "@/lib/publish/store";
import { PDF_PLACEHOLDER, PublishBody, bearer, json, sanitizeSiteHtml } from "@/lib/publish/http";
import { timingSafeEqual } from "node:crypto";

// PATCH — update a published portfolio; DELETE — unpublish. Both need the owner token.
export const maxDuration = 30;

async function authorize(req: Request, slug: string) {
  const store = getStore();
  if (!store) return { error: json({ error: "not-configured", message: "Публикация не настроена на сервере." }, 503) } as const;
  const rec = await store.get(slug);
  if (!rec) return { error: json({ error: "not-found", message: "Сайт не найден." }, 404) } as const;
  const a = Buffer.from(hashToken(bearer(req)));
  const b = Buffer.from(rec.ownerHash);
  if (a.length !== b.length || !timingSafeEqual(a, b))
    return {
      error: json({ error: "forbidden", message: "Это не ваш сайт: управлять им можно только из браузера, где его опубликовали." }, 403),
    } as const;
  return { store, rec } as const;
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/publish/[slug]">) {
  const { slug } = await ctx.params;
  const auth = await authorize(req, slug);
  if ("error" in auth) return auth.error;
  const parsed = PublishBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid", message: "Неверные данные сайта." }, 400);
  const html = sanitizeSiteHtml(parsed.data.html).replaceAll(PDF_PLACEHOLDER, `/p/${slug}/resume.pdf`);
  await auth.store.save({
    slug,
    ownerHash: auth.rec.ownerHash,
    html,
    pdf: parsed.data.pdfBase64 ? Buffer.from(parsed.data.pdfBase64, "base64") : undefined,
  });
  return json({ slug, url: `/p/${slug}` });
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/publish/[slug]">) {
  const { slug } = await ctx.params;
  const auth = await authorize(req, slug);
  if ("error" in auth) return auth.error;
  await auth.store.unpublish(slug);
  return json({ slug, unpublished: true });
}
