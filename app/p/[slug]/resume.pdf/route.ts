import { getStore } from "@/lib/publish/store";

export async function GET(_req: Request, ctx: RouteContext<"/p/[slug]/resume.pdf">) {
  const { slug } = await ctx.params;
  const pdf = await getStore()
    ?.getPdf(slug)
    .catch(() => null);
  if (!pdf) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${slug}.pdf"`,
      "cache-control": "public, max-age=0, must-revalidate",
    },
  });
}
