import { getStore } from "@/lib/publish/store";
import { SITE_CSP } from "@/lib/publish/http";

// Public portfolio page. Served as stored HTML with a strict CSP.
const notFound = () =>
  new Response(
    `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Сайт не найден</title><body style="font:18px/1.5 system-ui;display:grid;place-items:center;min-height:90vh;color:#18202b"><div style="max-width:32rem;padding:24px"><h1>Сайт не найден</h1><p>Ссылка устарела, или автор снял портфолио с публикации.</p></div></body></html>`,
    { status: 404, headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" } },
  );

export async function GET(_req: Request, ctx: RouteContext<"/p/[slug]">) {
  const { slug } = await ctx.params;
  const store = getStore();
  const rec = store ? await store.get(slug).catch(() => null) : null;
  if (!rec || rec.unpublished) return notFound();
  return new Response(rec.html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": SITE_CSP,
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "cache-control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
