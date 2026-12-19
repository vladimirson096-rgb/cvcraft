"use client";

/** Upload a PDF/DOCX to the server and get its text back. */
export async function extractText(file: File): Promise<{ text: string; kind: "pdf" | "docx"; warning?: "scan" }> {
  if (!/\.(pdf|docx)$/i.test(file.name)) throw new Error("Поддерживаются только PDF и DOCX.");
  if (file.size > 10 * 1024 * 1024) throw new Error("Файл больше 10 МБ.");
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/files/extract", { method: "POST", body: form }).catch(() => null);
  if (!res) throw new Error("Нет связи с сервером.");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message ?? "Не удалось прочитать файл.");
  return data;
}
