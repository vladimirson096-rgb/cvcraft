"use client";

import type { Resume } from "@/lib/schema/resume";

// Browser side of exports: file names, downloads, PDF request (SPEC §6).

export function baseName(r: Resume) {
  const raw = [r.personal.fullName, r.personal.title].filter(Boolean).join(" ") || "Резюме";
  return raw.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, "_").slice(0, 100);
}

export function download(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result as string);
    fr.onerror = () => rej(fr.error);
    fr.readAsDataURL(blob);
  });

/** CSS text of all same-origin stylesheets (Tailwind, template styles, @font-face). */
function collectCss() {
  let css = "";
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      css += Array.from(sheet.cssRules)
        .map((r) => r.cssText)
        .join("\n");
    } catch {
      /* cross-origin sheet — not ours */
    }
  }
  return css;
}

/** The printable pages exactly as rendered, with images inlined. */
export async function printableHtml() {
  const root = document.querySelector(".print-root");
  if (!root) throw new Error("Лист ещё не готов");
  const clone = root.cloneNode(true) as HTMLElement;
  for (const img of Array.from(clone.querySelectorAll("img"))) {
    if (img.src.startsWith("blob:")) img.src = await toDataUrl(await (await fetch(img.src)).blob());
  }
  return { html: clone.innerHTML, css: collectCss() };
}

export async function exportPdf(r: Resume) {
  const { html, css } = await printableHtml();
  const filename = `${baseName(r)}.pdf`;
  const res = await fetch("/api/export/pdf", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ html, css, filename }) }).catch(() => null);
  if (!res) throw new Error("Нет связи с сервером.");
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message ?? "Не удалось собрать PDF.");
  const blob = await res.blob();
  download(blob, filename);
  return blob;
}

export async function exportDocx(r: Resume) {
  const { resumeDocx } = await import("./docx");
  const blob = await resumeDocx(r);
  download(blob, `${baseName(r)}.docx`);
  return blob;
}
