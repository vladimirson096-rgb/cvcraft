import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

// Published portfolios (SPEC §7, §3.3).
// Production: Neon Postgres (metadata) + Vercel Blob (HTML and PDF).
// Development and tests: files under .data/ — never used on Vercel, where the FS is read-only.

export type Portfolio = { slug: string; ownerHash: string; html: string; hasPdf: boolean; unpublished: boolean; updatedAt: string };

export interface PortfolioStore {
  kind: "neon-blob" | "fs";
  get(slug: string): Promise<Portfolio | null>;
  getPdf(slug: string): Promise<Uint8Array | null>;
  save(rec: { slug: string; ownerHash: string; html: string; pdf?: Uint8Array }): Promise<void>;
  unpublish(slug: string): Promise<void>;
}

export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const newToken = () => randomBytes(24).toString("base64url");

const TR: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya", ў: "o", қ: "q", ғ: "g", ҳ: "h" };

export function slugify(name: string) {
  const base = name
    .toLowerCase()
    .split("")
    .map((c) => TR[c] ?? c)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const tail = randomBytes(3).toString("hex").slice(0, 4);
  return `${base || "portfolio"}-${tail}`;
}

export function publishingConfigured(env = process.env) {
  return Boolean(env.DATABASE_URL && env.BLOB_READ_WRITE_TOKEN);
}

export function getStore(env = process.env): PortfolioStore | null {
  if (publishingConfigured(env)) return neonBlobStore(env);
  if (!env.VERCEL) return fsStore(path.join(process.cwd(), ".data", "portfolios"));
  return null;
}

/* ------------------------------- Neon + Blob ------------------------------- */

function neonBlobStore(env: NodeJS.ProcessEnv): PortfolioStore {
  let ready: Promise<unknown> | null = null;
  const sql = async () => {
    const { neon } = await import("@neondatabase/serverless");
    const q = neon(env.DATABASE_URL!);
    ready ??= q`create table if not exists portfolios (
      slug text primary key, owner_hash text not null, html_url text not null, pdf_url text,
      unpublished boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now())`;
    await ready;
    return q;
  };
  const blob = () => import("@vercel/blob");
  type Row = { slug: string; owner_hash: string; html_url: string; pdf_url: string | null; unpublished: boolean; updated_at: string };

  return {
    kind: "neon-blob",
    async get(slug) {
      const q = await sql();
      const [row] = (await q`select * from portfolios where slug = ${slug}`) as Row[];
      if (!row) return null;
      const html = row.unpublished ? "" : await (await fetch(row.html_url, { cache: "no-store" })).text();
      return { slug, ownerHash: row.owner_hash, html, hasPdf: Boolean(row.pdf_url), unpublished: row.unpublished, updatedAt: String(row.updated_at) };
    },
    async getPdf(slug) {
      const q = await sql();
      const [row] = (await q`select pdf_url, unpublished from portfolios where slug = ${slug}`) as Row[];
      if (!row?.pdf_url || row.unpublished) return null;
      return new Uint8Array(await (await fetch(row.pdf_url, { cache: "no-store" })).arrayBuffer());
    },
    async save({ slug, ownerHash, html, pdf }) {
      const { put, del } = await blob();
      // Every version gets its own blob URL: overwriting one pathname would leave the
      // old copy in the Blob CDN cache, and an update would not show up right away.
      const opts = { access: "public" as const, addRandomSuffix: true, token: env.BLOB_READ_WRITE_TOKEN };
      const h = await put(`portfolios/${slug}/index.html`, html, { ...opts, contentType: "text/html; charset=utf-8" });
      const p = pdf ? await put(`portfolios/${slug}/resume.pdf`, Buffer.from(pdf), { ...opts, contentType: "application/pdf" }) : null;
      const q = await sql();
      const [prev] = (await q`select html_url, pdf_url from portfolios where slug = ${slug}`) as Row[];
      await q`insert into portfolios (slug, owner_hash, html_url, pdf_url) values (${slug}, ${ownerHash}, ${h.url}, ${p?.url ?? null})
        on conflict (slug) do update set html_url = excluded.html_url, pdf_url = coalesce(excluded.pdf_url, portfolios.pdf_url), unpublished = false, updated_at = now()`;
      const stale = prev ? [prev.html_url, ...(p && prev.pdf_url ? [prev.pdf_url] : [])].filter((u) => u !== h.url && u !== p?.url) : [];
      if (stale.length) await del(stale, { token: env.BLOB_READ_WRITE_TOKEN }).catch(() => undefined);
    },
    async unpublish(slug) {
      const q = await sql();
      const [row] = (await q`update portfolios set unpublished = true, updated_at = now() where slug = ${slug} returning html_url, pdf_url`) as Row[];
      if (row) {
        const { del } = await blob();
        await del([row.html_url, ...(row.pdf_url ? [row.pdf_url] : [])], { token: env.BLOB_READ_WRITE_TOKEN }).catch(() => undefined);
      }
    },
  };
}

/* ---------------------------------- Files ---------------------------------- */

function fsStore(root: string): PortfolioStore {
  const dir = (slug: string) => path.join(root, slug.replace(/[^a-z0-9-]/g, ""));
  const meta = async (slug: string) => JSON.parse(await readFile(path.join(dir(slug), "meta.json"), "utf8").catch(() => "null"));
  return {
    kind: "fs",
    async get(slug) {
      const m = await meta(slug);
      if (!m) return null;
      const html = m.unpublished ? "" : await readFile(path.join(dir(slug), "index.html"), "utf8");
      return { slug, ownerHash: m.ownerHash, html, hasPdf: m.hasPdf, unpublished: m.unpublished, updatedAt: m.updatedAt };
    },
    async getPdf(slug) {
      const m = await meta(slug);
      if (!m?.hasPdf || m.unpublished) return null;
      return new Uint8Array(await readFile(path.join(dir(slug), "resume.pdf")));
    },
    async save({ slug, ownerHash, html, pdf }) {
      await mkdir(dir(slug), { recursive: true });
      const prev = await meta(slug);
      await writeFile(path.join(dir(slug), "index.html"), html);
      if (pdf) await writeFile(path.join(dir(slug), "resume.pdf"), pdf);
      await writeFile(path.join(dir(slug), "meta.json"), JSON.stringify({ ownerHash, hasPdf: Boolean(pdf) || Boolean(prev?.hasPdf), unpublished: false, updatedAt: new Date().toISOString() }));
    },
    async unpublish(slug) {
      const m = await meta(slug);
      if (!m) return;
      await rm(path.join(dir(slug), "index.html"), { force: true });
      await rm(path.join(dir(slug), "resume.pdf"), { force: true });
      await writeFile(path.join(dir(slug), "meta.json"), JSON.stringify({ ...m, hasPdf: false, unpublished: true, updatedAt: new Date().toISOString() }));
    },
  };
}
