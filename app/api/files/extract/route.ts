import { clientKey, rateLimited } from "@/lib/ai/http";

// PDF/DOCX → plain text (SPEC §6.3). Used for resume import and vacancy upload.
export const maxDuration = 30;

const MAX = 10 * 1024 * 1024;
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  if (rateLimited(`extract:${clientKey(req)}`, 30))
    return json({ error: "rate-limited", message: "Слишком много файлов подряд. Повторите через минуту." }, 429);
  let file: File | null = null;
  try {
    file = (await req.formData()).get("file") as File | null;
  } catch {
    return json({ error: "bad-form", message: "Ожидался файл в поле «file»." }, 400);
  }
  if (!file || typeof file === "string") return json({ error: "no-file", message: "Файл не получен." }, 400);
  if (file.size > MAX) return json({ error: "too-large", message: "Файл больше 10 МБ." }, 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const head = new TextDecoder().decode(bytes.slice(0, 5));
  try {
    if (head.startsWith("%PDF")) {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes);
      const { text } = await extractText(pdf, { mergePages: true });
      const clean = text
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      return json({ text: clean, kind: "pdf", pages: pdf.numPages, warning: clean.length < 200 ? "scan" : undefined });
    }
    if (head.startsWith("PK")) {
      const mammoth = await import("mammoth");
      const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
      return json({ text: value.replace(/\n{3,}/g, "\n\n").trim(), kind: "docx" });
    }
  } catch {
    return json({ error: "unreadable", message: "Не удалось прочитать файл. Возможно, он повреждён или защищён паролем." }, 422);
  }
  return json({ error: "unsupported", message: "Поддерживаются только PDF и DOCX." }, 415);
}
