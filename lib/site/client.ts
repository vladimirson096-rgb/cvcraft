"use client";

import type { Resume } from "@/lib/schema/resume";
import type { Site } from "@/lib/schema/site";
import { db } from "@/lib/db/local";
import { renderSite, siteDocument, type SiteAssets } from "./render";
import { baseName, download, printableHtml } from "@/lib/export/client";

// Browser side of the portfolio: assets, preview document, ZIP, publish (TASKS 13–14).

const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });

/** @font-face rules of the app (they point to /fonts/...). */
export function appFontCss() {
  let css = "";
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) if (rule instanceof CSSFontFaceRule) css += rule.cssText + "\n";
    } catch {
      /* cross-origin */
    }
  }
  return css;
}

export async function siteBlobs(resume: Resume) {
  const photo = resume.personal.photo ? (await db.assets.get(resume.personal.photo.assetId))?.blob : undefined;
  const covers: Record<string, Blob> = {};
  for (const s of resume.sections)
    if (s.type === "projects")
      for (const p of s.items)
        if (p.cover) {
          const b = (await db.assets.get(p.cover.assetId))?.blob;
          if (b) covers[p.id] = b;
        }
  return { photo, covers };
}

export async function inlineAssets(resume: Resume, pdfHref?: string): Promise<SiteAssets> {
  const { photo, covers } = await siteBlobs(resume);
  const out: SiteAssets = { pdfHref, covers: {} };
  if (photo) out.photo = await blobToDataUrl(photo);
  for (const [id, b] of Object.entries(covers)) out.covers![id] = await blobToDataUrl(b);
  return out;
}

/** Full HTML document with everything inlined (preview, publishing). */
export async function siteHtml(resume: Resume, site: Site, pdfHref?: string) {
  const parts = renderSite(resume, site, await inlineAssets(resume, pdfHref), { fontCss: appFontCss(), fontBase: "/fonts/" });
  return siteDocument(resume, site, parts);
}

async function resumePdf(): Promise<Blob | null> {
  try {
    const { html, css } = await printableHtml();
    const res = await fetch("/api/export/pdf", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ html, css, filename: "resume.pdf" }) });
    return res.ok ? await res.blob() : null;
  } catch {
    return null;
  }
}

/** ZIP: index.html, styles.css, script.js, assets/, fonts/, resume.pdf (SPEC §7). */
export async function exportSiteZip(resume: Resume, site: Site) {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const { photo, covers } = await siteBlobs(resume);
  const assets: SiteAssets = { pdfHref: "resume.pdf", covers: {} };
  if (photo) {
    zip.file("assets/photo.jpg", photo);
    assets.photo = "assets/photo.jpg";
  }
  for (const [id, b] of Object.entries(covers)) {
    zip.file(`assets/cover-${id}.jpg`, b);
    assets.covers![id] = `assets/cover-${id}.jpg`;
  }
  const parts = renderSite(resume, site, assets, { fontCss: appFontCss(), fontBase: "fonts/" });
  zip.file("index.html", siteDocument(resume, site, parts, { cssHref: "styles.css", jsHref: parts.js ? "script.js" : undefined }));
  zip.file("styles.css", parts.css);
  if (parts.js) zip.file("script.js", parts.js);
  for (const f of parts.fonts) {
    const res = await fetch(`/fonts/${f}`);
    if (res.ok) zip.file(`fonts/${f}`, await res.blob());
  }
  const pdf = await resumePdf();
  if (pdf) zip.file("resume.pdf", pdf);
  const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
  download(blob, `${baseName(resume)}_site.zip`);
  return { blob, withPdf: Boolean(pdf) };
}

async function pdfBase64() {
  const pdf = await resumePdf();
  if (!pdf) return undefined;
  const url = await blobToDataUrl(pdf);
  return url.slice(url.indexOf(",") + 1);
}

export class PublishError extends Error {}

async function call(method: "POST" | "PATCH" | "DELETE", url: string, body?: unknown, token?: string) {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => null);
  if (!res) throw new PublishError("Нет связи с сервером.");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new PublishError(data.message ?? "Публикация не удалась.");
  return data;
}

/** Publish or update; stores slug and owner token on the site record. */
export async function publishSite(resume: Resume, site: Site): Promise<Site> {
  const html = await siteHtml(resume, site, "__CVCRAFT_PDF__");
  const body = { html, pdfBase64: await pdfBase64(), name: resume.personal.fullName || resume.personal.title };
  if (site.publish) {
    await call("PATCH", `/api/publish/${site.publish.slug}`, body, site.publish.ownerToken);
    const next = { ...site, publish: { ...site.publish, publishedAt: Date.now() } };
    await db.sites.put(next);
    return next;
  }
  const r = await call("POST", "/api/publish", body);
  const next = { ...site, publish: { slug: r.slug, ownerToken: r.ownerToken, publishedAt: Date.now() } };
  await db.sites.put(next);
  return next;
}

export async function unpublishSite(site: Site): Promise<Site> {
  if (!site.publish) return site;
  await call("DELETE", `/api/publish/${site.publish.slug}`, undefined, site.publish.ownerToken);
  const next = { ...site, publish: undefined };
  await db.sites.put(next);
  return next;
}
