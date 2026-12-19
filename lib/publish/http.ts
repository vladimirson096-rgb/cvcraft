import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { REVEAL_JS } from "@/lib/site/render";

// Shared bits of the publish API and the public page.
export const PDF_PLACEHOLDER = "__CVCRAFT_PDF__";

export const PublishBody = z.object({
  html: z.string().min(100).max(3_000_000),
  pdfBase64: z.string().max(4_000_000).optional(),
  name: z.string().max(120).default(""),
});

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });

export function bearer(req: Request) {
  return req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
}

const scriptHash = `'sha256-${createHash("sha256").update(REVEAL_JS).digest("base64")}'`;

/** Published pages run only our own reveal script; no external requests except https images. */
export const SITE_CSP = [
  "default-src 'none'",
  "img-src 'self' data: https:",
  "style-src 'unsafe-inline'",
  "font-src 'self'",
  `script-src ${scriptHash}`,
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self'",
].join("; ");

/** Drop any script that is not our reveal script (the HTML comes from the browser). */
export function sanitizeSiteHtml(html: string) {
  return html.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (m, body: string) => (body.trim() === REVEAL_JS ? m : "")).replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, "");
}
