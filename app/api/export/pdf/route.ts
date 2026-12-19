import { z } from "zod";
import { htmlToPdf } from "@/lib/export/pdf-server";
import { clientKey, rateLimited } from "@/lib/ai/http";

export const maxDuration = 60;

const Body = z.object({
  html: z.string().min(50).max(4_000_000),
  css: z.string().max(1_500_000),
  filename: z.string().max(150).default("resume.pdf"),
});
const json = (data: unknown, status: number) => Response.json(data, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  if (rateLimited(`pdf:${clientKey(req)}`, 10))
    return json({ error: "rate-limited", message: "Слишком много выгрузок подряд. Повторите через минуту." }, 429);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid", message: "Неверные данные для PDF." }, 400);
  try {
    const pdf = await htmlToPdf(parsed.data.html, parsed.data.css);
    const name = parsed.data.filename.replace(/[\\/:*?"<>|]+/g, "_");
    return new Response(Buffer.from(pdf), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="resume.pdf"; filename*=UTF-8''${encodeURIComponent(name)}`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    console.error("[pdf]", e instanceof Error ? e.message : e);
    return json({ error: "pdf-failed", message: "Не удалось собрать PDF. Попробуйте ещё раз или воспользуйтесь печатью в PDF." }, 500);
  }
}
