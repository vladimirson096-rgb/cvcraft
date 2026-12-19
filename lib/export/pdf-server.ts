import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

// Vector PDF from the same HTML/CSS as the on-screen sheet (SPEC §6.1).
// The page is offline: only data: URLs and our own font files are served; everything else is aborted.

const FONT_HOST = "http://cvcraft.local";

// Fluid Compute runs several requests in one instance. Unpacking Chromium must happen once:
// two parallel unpacks race, and spawning a binary still being written fails with ETXTBSY.
let chromiumPath: Promise<string> | null = null;

async function launch() {
  const puppeteer = (await import("puppeteer-core")).default;
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    const chromium = (await import("@sparticuz/chromium")).default;
    chromiumPath ??= chromium.executablePath().catch((e) => {
      chromiumPath = null;
      throw e;
    });
    return puppeteer.launch({ args: chromium.args, executablePath: await chromiumPath, headless: true });
  }
  const executablePath = process.env.CHROME_EXECUTABLE_PATH;
  if (!executablePath) throw new Error("CHROME_EXECUTABLE_PATH is not set (path to Chrome/Chromium for local PDF export)");
  return puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
}

export async function htmlToPdf(bodyHtml: string, css: string): Promise<Uint8Array> {
  const safeBody = bodyHtml.replace(/<script[\s\S]*?<\/script>/gi, "");
  // print must wait for real fonts, never swap in a fallback
  const safeCss = css.replace(/<\/style/gi, "").replace(/font-display:\s*swap/g, "font-display: block");
  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><base href="${FONT_HOST}/">
<style>${safeCss}</style>
<style>@page{size:A4;margin:0} html,body{margin:0;padding:0;background:#fff} .print-root{display:block!important}
.print-page{width:210mm;height:297mm;overflow:hidden;break-after:page;page-break-after:always} .print-page:last-child{break-after:auto;page-break-after:auto}</style>
</head><body><div class="print-root">${safeBody}</div></body></html>`;

  const browser = await launch();
  try {
    const page = await browser.newPage();
    // page scripts are stripped above and the network is closed; JS stays on so we can await fonts
    await page.setRequestInterception(true);
    page.on("request", async (req) => {
      const url = req.url();
      if (url.startsWith("data:")) return req.continue();
      // font URLs arrive absolutised by the browser's CSSOM (any host) — always serve them from disk
      const pathname = /^https?:/.test(url) ? new URL(url).pathname : "";
      if (pathname.startsWith("/fonts/")) {
        const rel = decodeURIComponent(pathname).replace(/^\/+/, "");
        if (!/^fonts\/[\w-]+\/[\w.-]+\.woff2$/.test(rel)) return req.abort();
        try {
          const body = await readFile(path.join(process.cwd(), "public", rel));
          // fonts are cross-origin for an about:blank document → they need CORS or they are discarded
          return req.respond({ status: 200, contentType: "font/woff2", headers: { "access-control-allow-origin": "*" }, body });
        } catch {
          return req.abort();
        }
      }
      if (url === `${FONT_HOST}/`) return req.continue();
      return req.abort();
    });
    await page.setContent(html, { waitUntil: "load", timeout: 20_000 });
    // touch every font used on the page, then wait until all of them are loaded
    await page.evaluate(async () => {
      const used = new Set<string>();
      document.querySelectorAll("body *").forEach((el) => used.add(getComputedStyle(el).fontFamily));
      await Promise.all([...used].map((f) => document.fonts.load(`16px ${f}`, "АаZz09").catch(() => [])));
      await document.fonts.ready;
    });
    await page.waitForFunction(() => document.fonts.status === "loaded", { timeout: 10_000 });
    return await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true, tagged: true });
  } finally {
    await browser.close();
  }
}
