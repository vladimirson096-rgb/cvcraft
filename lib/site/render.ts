import type { Resume, Section } from "@/lib/schema/resume";
import type { Site } from "@/lib/schema/site";
import { FONTS, type FontId } from "@/lib/fonts";
import { formatPeriod, formatYearMonth } from "@/lib/format";

// Portfolio site generator (SPEC §7). Pure string output, no React — the same HTML is used for the
// preview iframe, the published page /p/[slug] and the ZIP export, so all three look identical.

export type SiteAssets = { photo?: string; covers?: Record<string, string>; pdfHref?: string };
export type SiteParts = { html: string; css: string; js: string; fonts: string[] };

export const SITE_TEMPLATES = [
  { id: "aurora", name: "Контраст", note: "Первый экран в основном цвете с крупным именем, секции чередуют фон" },
  { id: "grid", name: "Сетка", note: "Секции блоками по две в ряд, опыт и проекты на всю ширину" },
  { id: "editorial", name: "Журнал", note: "Узкая колонка текста, заголовки с засечками" },
] as const;

export const SITE_SECTION_TITLES: Record<Site["sections"][number]["type"], string> = {
  hero: "Первый экран",
  about: "О себе",
  experience: "Опыт",
  education: "Образование",
  skills: "Навыки",
  projects: "Проекты",
  contacts: "Контакты",
};

export function defaultSite(resume: Resume, id: string): Site {
  return {
    id,
    projectId: resume.projectId,
    resumeId: resume.id,
    templateId: "aurora",
    theme: { primary: resume.theme.palette.primary, background: "#ffffff", fontHeading: "unbounded", fontBody: "manrope" },
    sections: (["hero", "about", "experience", "projects", "skills", "education", "contacts"] as const).map((type) => ({ id: type, type, hidden: false })),
    animations: "fade",
    updatedAt: Date.now(),
  };
}

const esc = (s = "") => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** Only http(s)/mailto/tel links survive; everything else becomes "#". */
export const safeUrl = (u = "") => {
  const v = u.trim();
  if (/^(https?:\/\/|mailto:|tel:)/i.test(v)) return esc(v);
  if (/^[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(v)) return esc(`https://${v}`);
  return "#";
};

const find = <T extends Section["type"]>(r: Resume, type: T) => r.sections.find((s) => s.type === type && !s.hidden && s.items.length) as Extract<Section, { type: T }> | undefined;

function sectionHtml(type: Site["sections"][number]["type"], r: Resume, a: SiteAssets): string {
  const p = r.personal;
  switch (type) {
    case "hero":
      return `<header class="hero" id="top"><div class="wrap hero-in">
${a.photo ? `<img class="hero-photo ${r.personal.photo?.crop ?? "circle"}" src="${a.photo}" alt="${esc(p.fullName)}">` : ""}
<div class="hero-text"><h1>${esc(p.fullName || "Имя Фамилия")}</h1><p class="hero-title">${esc(p.title)}</p>
${p.city ? `<p class="hero-meta">${esc(p.city)}</p>` : ""}
<div class="hero-actions">${a.pdfHref ? `<a class="btn" href="${esc(a.pdfHref)}" download>Скачать резюме (PDF)</a>` : ""}${p.email ? `<a class="btn ghost" href="mailto:${esc(p.email)}">Написать</a>` : ""}</div></div>
</div></header>`;
    case "about":
      return r.summary.trim() ? `<section class="sec reveal" id="about"><div class="wrap"><h2>О себе</h2><p class="lead">${esc(r.summary).replace(/\n/g, "<br>")}</p></div></section>` : "";
    case "experience": {
      const s = find(r, "experience");
      if (!s) return "";
      return `<section class="sec reveal" id="experience"><div class="wrap"><h2>${esc(s.title)}</h2><ol class="timeline">${s.items
        .map(
          (e) => `<li><div class="when">${esc(formatPeriod(e.start, e.end))}</div><div><h3>${esc(e.position)}</h3><p class="org">${esc([e.company, e.city].filter(Boolean).join(", "))}</p>
<ul>${[...e.duties, ...e.achievements]
            .filter((x) => x.trim())
            .map((x) => `<li>${esc(x)}</li>`)
            .join("")}</ul></div></li>`,
        )
        .join("")}</ol></div></section>`;
    }
    case "education": {
      const s = find(r, "education");
      const c = [find(r, "courses"), find(r, "certificates")].filter(Boolean) as Extract<Section, { type: "courses" }>[];
      if (!s && !c.length) return "";
      return `<section class="sec reveal" id="education"><div class="wrap"><h2>${esc(s?.title ?? "Образование")}</h2><div class="cards">${(s?.items ?? [])
        .map((e) => `<article class="card"><h3>${esc(e.institution)}</h3><p class="org">${esc([e.degree, e.field].filter(Boolean).join(", "))}</p><p class="when">${esc(formatPeriod(e.start, e.end))}</p></article>`)
        .join("")}${c
        .flatMap((x) => x.items)
        .map((x) => `<article class="card"><h3>${esc(x.name)}</h3><p class="org">${esc(x.issuer ?? "")}</p><p class="when">${esc(formatYearMonth(x.date))}</p></article>`)
        .join("")}</div></div></section>`;
    }
    case "skills": {
      const s = find(r, "skills");
      const l = find(r, "languages");
      if (!s && !l) return "";
      return `<section class="sec reveal" id="skills"><div class="wrap"><h2>${esc(s?.title ?? "Навыки")}</h2>${s ? `<ul class="tags">${s.items.map((k) => `<li>${esc(k.name)}</li>`).join("")}</ul>` : ""}${
        l ? `<h3 class="sub">Языки</h3><ul class="langs">${l.items.map((x) => `<li><span>${esc(x.name)}</span><span>${esc(x.level === "native" ? "родной" : x.level)}</span></li>`).join("")}</ul>` : ""
      }</div></section>`;
    }
    case "projects": {
      const s = find(r, "projects");
      if (!s) return "";
      return `<section class="sec reveal" id="projects"><div class="wrap"><h2>${esc(s.title)}</h2><div class="gallery">${s.items
        .map(
          (x) => `<article class="project">${a.covers?.[x.id] ? `<img src="${a.covers[x.id]}" alt="">` : `<div class="cover-ph" aria-hidden="true">${esc(x.name.slice(0, 1))}</div>`}
<div class="project-body"><h3>${esc(x.name)}</h3>${x.role ? `<p class="org">${esc(x.role)}</p>` : ""}<p>${esc(x.description)}</p>
${x.tags.length ? `<ul class="tags small">${x.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}${x.url ? `<a class="more" href="${safeUrl(x.url)}" target="_blank" rel="noopener">Открыть проект</a>` : ""}</div></article>`,
        )
        .join("")}</div></div></section>`;
    }
    case "contacts": {
      const items = [
        p.email && `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`,
        p.phone && `<a href="tel:${esc(p.phone.replace(/[^\d+]/g, ""))}">${esc(p.phone)}</a>`,
        ...p.links.map((l) => `<a href="${safeUrl(l.url)}" target="_blank" rel="noopener">${esc(l.label || l.url)}</a>`),
      ].filter(Boolean);
      if (!items.length) return "";
      return `<section class="sec contacts reveal" id="contacts"><div class="wrap"><h2>Контакты</h2><ul class="contact-list">${items.map((i) => `<li>${i}</li>`).join("")}</ul>${
        a.pdfHref ? `<a class="btn" href="${esc(a.pdfHref)}" download>Скачать резюме (PDF)</a>` : ""
      }</div></section>`;
    }
  }
}

function fontFaces(families: string[], fontBase: string, fontCss: string) {
  // keep only @font-face blocks of the families we use, rewrite urls to fontBase
  const blocks = fontCss.match(/@font-face\s*{[^}]*}/g) ?? [];
  // CSSOM writes one-word families unquoted (font-family: Unbounded;) — match both forms
  const used = blocks.filter((b) => families.some((f) => new RegExp(`font-family:\\s*["']?${f.replace(/\s+/g, "\\s+")}["']?\\s*;`).test(b)));
  const files = new Set<string>();
  const css = used
    .map((b) =>
      b.replace(/url\((["']?)\/fonts\/([^)"']+)\1\)/g, (_, q, rel) => {
        files.add(rel);
        return `url(${fontBase}${rel})`;
      }),
    )
    .join("\n");
  return { css, files: [...files] };
}

function baseCss(site: Site, body: string, head: string) {
  const c = site.theme.primary;
  const bg = site.theme.background;
  return `:root{--c:${c};--bg:${bg};--ink:#16191f;--muted:#5b6470;--line:#dfe3e8;--fb:${body};--fh:${head}}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--fb);font-size:17px;line-height:1.6;-webkit-font-smoothing:antialiased}
img{max-width:100%;display:block}a{color:var(--c)}h1,h2,h3{font-family:var(--fh);line-height:1.15;margin:0;text-wrap:balance}
.wrap{width:min(1100px,100% - 40px);margin:0 auto}.sec{padding:72px 0}.sec h2{font-size:clamp(26px,4vw,38px);margin-bottom:28px}
.lead{font-size:clamp(18px,2.2vw,21px);max-width:62ch;margin:0}.org{color:var(--muted);margin:4px 0 8px}.when{color:var(--muted);font-size:15px}
.btn{display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:999px;background:var(--c);color:#fff;text-decoration:none;font-weight:600;border:2px solid var(--c)}
.btn.ghost{background:transparent;color:inherit;border-color:currentColor}.btn:focus-visible,a:focus-visible{outline:3px solid #ffe34d;outline-offset:3px}
.hero-actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}.hero-photo{width:clamp(120px,18vw,180px);height:clamp(120px,18vw,180px);object-fit:cover}.hero-photo.circle{border-radius:50%}.hero-photo.square{border-radius:16px}
.timeline{list-style:none;margin:0;padding:0;display:grid;gap:36px}.timeline>li{display:grid;grid-template-columns:200px 1fr;gap:24px}.timeline ul{margin:0;padding-left:20px}.timeline li li{margin:4px 0}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}.card{padding:20px;border:1px solid var(--line);border-radius:14px;background:rgba(255,255,255,.6)}
.tags{list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:10px}.tags li{padding:8px 14px;border-radius:999px;border:1.5px solid var(--c)}.tags.small li{padding:3px 10px;font-size:14px}
.sub{margin:32px 0 12px;font-size:20px}.langs{list-style:none;padding:0;margin:0;max-width:420px}.langs li{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line)}
.gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:20px}.project{border:1px solid var(--line);border-radius:16px;overflow:hidden;background:#fff;color:var(--ink)}
.project img,.cover-ph{aspect-ratio:16/9;width:100%;object-fit:cover}.cover-ph{display:grid;place-items:center;background:var(--c);color:#fff;font:700 56px var(--fh)}.project-body{padding:20px}.project-body p{margin:6px 0}.more{font-weight:600}
.contact-list{list-style:none;padding:0;margin:0 0 28px;display:grid;gap:10px;font-size:clamp(18px,2.4vw,24px)}
footer{padding:28px 0;color:var(--muted);font-size:14px;border-top:1px solid var(--line)}
@media (max-width:720px){.timeline>li{grid-template-columns:1fr;gap:6px}.sec{padding:52px 0}}
.anim-fade .reveal{opacity:0;transition:opacity .7s ease}.anim-slide .reveal{opacity:0;transform:translateY(28px);transition:opacity .7s ease,transform .7s ease}.reveal.in{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.reveal{opacity:1!important;transform:none!important;transition:none!important}html{scroll-behavior:auto}}`;
}

const TEMPLATE_CSS: Record<Site["templateId"], string> = {
  aurora: `.hero{background:var(--c);color:#fff;min-height:88vh;display:flex;align-items:center;padding:80px 0}.hero-in{display:flex;gap:40px;align-items:center;flex-wrap:wrap}
.hero h1{font-size:clamp(44px,8vw,96px);letter-spacing:-.02em}.hero-title{font-size:clamp(20px,2.6vw,28px);opacity:.85;margin:14px 0 0}.hero-meta{opacity:.7;margin:6px 0 0}
.hero .btn{background:#fff;color:var(--c);border-color:#fff}.hero .btn.ghost{background:transparent;color:#fff;border-color:rgba(255,255,255,.6)}
.sec:nth-of-type(even){background:color-mix(in srgb,var(--c) 6%,var(--bg))}.contacts{background:var(--c)!important;color:#fff}.contacts a{color:#fff}.contacts .btn{background:#fff;color:var(--c);border-color:#fff}`,
  grid: `body{background:color-mix(in srgb,var(--c) 5%,#f4f5f7)}.hero{padding:56px 0 24px}.hero-in{display:grid;grid-template-columns:auto 1fr;gap:28px;align-items:end;background:#fff;border-radius:24px;padding:36px;border:1px solid var(--line)}
.hero h1{font-size:clamp(36px,6vw,64px)}.hero-title{color:var(--c);font-weight:600;margin:10px 0 0;font-size:22px}.hero-meta{color:var(--muted);margin:4px 0 0}
.sec{padding:16px 0}.sec>.wrap{background:#fff;border:1px solid var(--line);border-radius:24px;padding:36px}.sec h2{font-size:28px}
@media (min-width:900px){main{display:grid;grid-template-columns:1fr 1fr;width:min(1100px,100% - 40px);margin:0 auto;gap:16px}main .sec{padding:0}main .sec>.wrap{width:auto;height:100%}main #experience,main #projects,main #about{grid-column:1/-1}}
@media (max-width:720px){.hero-in{grid-template-columns:1fr}}`,
  editorial: `body{font-size:18px}.wrap{width:min(760px,100% - 40px)}.hero{padding:96px 0 40px;border-bottom:1px solid var(--line)}.hero-in{display:flex;flex-direction:column;gap:28px}
.hero h1{font-size:clamp(42px,7vw,76px);font-weight:400;letter-spacing:-.01em}.hero-title{font-style:italic;font-size:24px;color:var(--c);margin:10px 0 0}.hero-meta{color:var(--muted)}
.sec h2{font-weight:400;font-size:34px;border-top:3px solid var(--ink);padding-top:14px}.timeline>li{grid-template-columns:150px 1fr}.cards{grid-template-columns:1fr}.card{border:none;border-bottom:1px solid var(--line);border-radius:0;padding:12px 0;background:none}
.gallery{grid-template-columns:1fr}.tags li{border-radius:2px;border-width:1px}.btn{border-radius:4px}`,
};

export const REVEAL_JS = `(()=>{const els=document.querySelectorAll('.reveal');if(!('IntersectionObserver'in window)||matchMedia('(prefers-reduced-motion: reduce)').matches){els.forEach(e=>e.classList.add('in'));return}const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});els.forEach(e=>io.observe(e))})();`;

/** Build the site. `fontCss` is the app's @font-face CSS (app/fonts.css), `fontBase` where fonts live. */
export function renderSite(resume: Resume, site: Site, assets: SiteAssets, opts: { fontCss: string; fontBase: string }): SiteParts {
  const head = FONTS[site.theme.fontHeading as FontId] ?? FONTS.unbounded;
  const body = FONTS[site.theme.fontBody as FontId] ?? FONTS.manrope;
  const faces = fontFaces([head.family, body.family], opts.fontBase, opts.fontCss);
  const sections = site.sections.filter((s) => !s.hidden);
  const hero = sections.find((s) => s.type === "hero") ? sectionHtml("hero", resume, assets) : "";
  const main = sections
    .filter((s) => s.type !== "hero")
    .map((s) => sectionHtml(s.type, resume, assets))
    .join("\n");
  const css = `${faces.css}\n${baseCss(site, body.stack, head.stack)}\n${TEMPLATE_CSS[site.templateId]}`;
  const js = site.animations === "none" ? "" : REVEAL_JS;
  const html = `${hero}<main>${main}</main><footer><div class="wrap">© ${new Date(site.updatedAt).getFullYear()} ${esc(resume.personal.fullName)}</div></footer>`;
  return { html, css, js, fonts: faces.files };
}

/** Self-contained document (preview & publishing). */
export function siteDocument(resume: Resume, site: Site, parts: SiteParts, opts: { cssHref?: string; jsHref?: string } = {}) {
  const p = resume.personal;
  const title = esc([p.fullName, p.title].filter(Boolean).join(" — ") || "Портфолио");
  const desc = esc(resume.summary.slice(0, 160));
  return `<!doctype html><html lang="${resume.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${desc}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:type" content="profile">
${opts.cssHref ? `<link rel="stylesheet" href="${opts.cssHref}">` : `<style>${parts.css}</style>`}
<noscript><style>.reveal{opacity:1!important;transform:none!important}</style></noscript>
</head><body class="tpl-${site.templateId} anim-${site.animations}">${parts.html}
${parts.js ? (opts.jsHref ? `<script src="${opts.jsHref}" defer></script>` : `<script>${parts.js}</script>`) : ""}</body></html>`;
}
