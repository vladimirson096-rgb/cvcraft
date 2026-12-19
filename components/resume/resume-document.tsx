"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { Resume, Section } from "@/lib/schema/resume";
import { TEMPLATES, type TemplateConfig } from "@/lib/templates";
import { buildBlocks, type Block } from "@/lib/layout/blocks";
import { paginate, type MeasuredBlock } from "@/lib/layout/paginate";
import { FONTS, type FontId } from "@/lib/fonts";
import { formatPeriod, formatYearMonth } from "@/lib/format";
import { db } from "@/lib/db/local";
import { cn } from "@/lib/utils";

export const PAGE = { w: 794, h: 1123 } as const;
export const MM = 96 / 25.4;
const PT = 96 / 72;

/* ------------------------------ contexts ------------------------------ */

type EditCtx = {
  editable: boolean;
  commit?: (path: string, value: string) => void;
  onFocusPath?: (path: string) => void;
  moveSection?: (index: number, dir: -1 | 1) => void;
};
const Edit = React.createContext<EditCtx>({ editable: false });

/** Vacancy highlights (Step 10): path → quotes to mark and the requirements they prove. */
export type HighlightEntry = { kind: "match" | "partial"; quotes: string[]; reqs: string[] };
export type Highlights = { map: Map<string, HighlightEntry>; active?: string };
const Highlight = React.createContext<Highlights | undefined>(undefined);

function markQuotes(value: string, h: HighlightEntry, active: boolean): React.ReactNode {
  const cls = cn(`r-hl-${h.kind}`, active && "r-hl-active");
  const lower = value.toLowerCase();
  const ranges: [number, number][] = [];
  for (const q of h.quotes) {
    const i = lower.indexOf(q.toLowerCase().trim());
    if (i >= 0 && q.trim()) ranges.push([i, i + q.trim().length]);
  }
  if (!ranges.length)
    return (
      <mark className={cls} data-req={h.reqs.join(" ")}>
        {value}
      </mark>
    );
  ranges.sort((a, b) => a[0] - b[0]);
  const out: React.ReactNode[] = [];
  let pos = 0;
  ranges.forEach(([a, b], i) => {
    if (a < pos) return;
    if (a > pos) out.push(value.slice(pos, a));
    out.push(
      <mark key={i} className={cls} data-req={h.reqs.join(" ")}>
        {value.slice(a, b)}
      </mark>,
    );
    pos = b;
  });
  out.push(value.slice(pos));
  return out;
}

/* ------------------------------ theme vars ------------------------------ */

export function themeVars(resume: Resume, cfg: TemplateConfig): React.CSSProperties {
  const t = resume.theme;
  const font = (id: string) => FONTS[id as FontId]?.stack ?? FONTS.golos.stack;
  return {
    "--c-primary": t.palette.primary,
    "--c-accent": t.palette.accent,
    "--c-text": t.palette.text,
    "--c-muted": t.palette.muted,
    "--c-bg": t.palette.background,
    "--f-head": font(t.fontHeading),
    "--f-body": font(t.fontBody),
    "--fs": `${(t.baseSize * PT).toFixed(3)}px`,
    "--lh": String(t.lineHeight),
    "--m": `${(t.pageMargin * MM).toFixed(2)}px`,
    "--gap": `${(t.sectionGap * MM).toFixed(2)}px`,
    "--side-w": cfg.side ? `${(cfg.side.widthMm * MM).toFixed(2)}px` : "0px",
    "--col-gap": `${(7 * MM).toFixed(2)}px`,
  } as React.CSSProperties;
}

/* ------------------------------ text atoms ------------------------------ */

/** A piece of resume text. In the editor it is editable in place and reports its path. */
function Txt({
  path,
  value,
  placeholder,
  multiline,
  className,
}: {
  path: string;
  value?: string;
  placeholder?: string;
  multiline?: boolean;
  className?: string;
}) {
  const { editable, commit, onFocusPath } = React.useContext(Edit);
  const hctx = React.useContext(Highlight);
  const hl = hctx?.map.get(path);
  const content = hl && value ? markQuotes(value, hl, Boolean(hctx?.active && hl.reqs.includes(hctx.active))) : value;
  const cls = className;
  if (!editable) return value ? <span className={cls}>{content}</span> : null;
  return (
    <span
      key={`${value}|${hl ? "h" : ""}`}
      className={cls}
      data-path={path}
      data-placeholder={placeholder}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck
      onFocus={() => onFocusPath?.(path)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !multiline) {
          e.preventDefault();
          (e.currentTarget as HTMLElement).blur();
        }
        if (e.key === "Escape") {
          e.currentTarget.textContent = value ?? "";
          (e.currentTarget as HTMLElement).blur();
        }
      }}
      onBlur={(e) => {
        const next = (e.currentTarget.textContent ?? "").replace(/ /g, " ");
        if (next !== (value ?? "")) commit?.(path, multiline ? next : next.trim());
      }}
    >
      {content}
    </span>
  );
}

function Photo({ resume }: { resume: Resume }) {
  const photo = resume.personal.photo;
  const url = useAssetUrl(photo?.assetId);
  if (!photo || !url) return null;
  // eslint-disable-next-line @next/next/no-img-element -- blob URL from IndexedDB
  return <img src={url} alt="" className={cn("r-photo", photo.crop)} />;
}

/** Object URL for an image stored in IndexedDB; revoked on change/unmount. */
export function useAssetUrl(assetId?: string) {
  const blob = useLiveQuery(async () => (assetId ? ((await db.assets.get(assetId))?.blob ?? null) : null), [assetId]);
  const url = React.useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);
  React.useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return url;
}

function contactItems(resume: Resume) {
  const p = resume.personal;
  return [
    p.city !== undefined && { path: "personal.city", value: p.city, ph: "Город" },
    p.email !== undefined && { path: "personal.email", value: p.email, ph: "Почта" },
    p.phone !== undefined && { path: "personal.phone", value: p.phone, ph: "Телефон" },
    ...p.links.map((l, i) => ({ path: `personal.links.${i}.label`, value: l.label || l.url.replace(/^https?:\/\//, ""), ph: "Ссылка" })),
  ].filter((x): x is { path: string; value: string; ph: string } => Boolean(x && x.value));
}

function Header({ resume, cfg }: { resume: Resume; cfg: TemplateConfig }) {
  const p = resume.personal;
  return (
    <header className="r-header" data-measure="header">
      <Photo resume={resume} />
      <div className="r-header-text">
        <div className="r-name">
          <Txt path="personal.fullName" value={p.fullName} placeholder="Имя и фамилия" />
        </div>
        <div className="r-title">
          <Txt path="personal.title" value={p.title} placeholder="Желаемая должность" />
        </div>
        {cfg.headerContacts && (
          <div className="r-contacts">
            {contactItems(resume).map((c) => (
              <span key={c.path}>
                <Txt path={c.path} value={c.value} placeholder={c.ph} />
              </span>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}

/* ------------------------------ blocks ------------------------------ */

/** Move-section handle shown next to a section title in the editor (keyboard accessible). */
function SectionTools({ index, count, title }: { index: number; count: number; title: string }) {
  const { editable, moveSection } = React.useContext(Edit);
  if (!editable || !moveSection) return null;
  return (
    <span className="r-sec-tools" contentEditable={false}>
      <button type="button" aria-label={`Поднять раздел «${title}»`} disabled={index === 0} onClick={() => moveSection(index, -1)}>
        ↑
      </button>
      <button type="button" aria-label={`Опустить раздел «${title}»`} disabled={index === count - 1} onClick={() => moveSection(index, 1)}>
        ↓
      </button>
    </span>
  );
}

const LANG: Record<string, string> = { native: "родной" };

function BlockView({ block, resume, cfg }: { block: Block; resume: Resume; cfg: TemplateConfig }) {
  const section = block.s !== undefined ? resume.sections[block.s] : undefined;
  const sp = `sections.${block.s}`;
  const ip = `${sp}.items.${block.i}`;

  switch (block.kind) {
    case "contacts":
      return (
        <div className="r-contacts-block">
          {contactItems(resume).map((c) => (
            <div key={c.path}>
              <Txt path={c.path} value={c.value} placeholder={c.ph} />
            </div>
          ))}
        </div>
      );
    case "section-title":
      return (
        <h3 className="r-sec-title">
          {section ? <Txt path={`${sp}.title`} value={section.title} /> : cfg.summaryTitle}
          {section && <SectionTools index={block.s!} count={resume.sections.length} title={section.title} />}
        </h3>
      );
    case "summary":
      return (
        <p className="r-summary">
          <Txt path="summary" value={resume.summary} multiline />
        </p>
      );
    case "exp-head": {
      const e = (section as Extract<Section, { type: "experience" }>).items[block.i!];
      const dates = <span className="r-dates">{formatPeriod(e.start, e.end)}</span>;
      const title = (
        <span className="r-entry-title">
          <Txt path={`${ip}.position`} value={e.position} placeholder="Должность" />
        </span>
      );
      const company = (
        <>
          <Txt path={`${ip}.company`} value={e.company} placeholder="Компания" />
          {e.city && (
            <>
              {", "}
              <Txt path={`${ip}.city`} value={e.city} />
            </>
          )}
        </>
      );
      if (cfg.dates === "left")
        return (
          <div className="r-entry">
            {dates}
            <div>
              {title}
              <div className="r-meta">{company}</div>
            </div>
          </div>
        );
      if (cfg.dates === "below")
        return (
          <div className="r-entry">
            <div>{title}</div>
            <div className="r-meta">
              {company} <span className="r-dates">· {formatPeriod(e.start, e.end)}</span>
            </div>
          </div>
        );
      return (
        <div className="r-entry">
          <div className="r-entry-row">
            <span>
              {title}
              {", "}
              <span className="r-entry-sub">{company}</span>
            </span>
            {dates}
          </div>
        </div>
      );
    }
    case "bullet": {
      const e = (section as Extract<Section, { type: "experience" }>).items[block.i!];
      return (
        <div className={cn("r-bullet", block.list === "achievements" && "ach")}>
          <Txt path={`${ip}.${block.list}.${block.b}`} value={e[block.list!][block.b!]} />
        </div>
      );
    }
    case "edu": {
      const e = (section as Extract<Section, { type: "education" }>).items[block.i!];
      const dates = <span className="r-dates">{formatPeriod(e.start, e.end)}</span>;
      const body = (
        <div>
          <span className="r-entry-title">
            <Txt path={`${ip}.institution`} value={e.institution} placeholder="Учебное заведение" />
          </span>
          {(e.degree || e.field) && (
            <div className="r-meta">
              <Txt path={`${ip}.degree`} value={e.degree} />
              {e.degree && e.field ? ", " : ""}
              <Txt path={`${ip}.field`} value={e.field} />
            </div>
          )}
          {e.details && (
            <div className="r-custom-text">
              <Txt path={`${ip}.details`} value={e.details} multiline />
            </div>
          )}
        </div>
      );
      return cfg.dates === "left" ? (
        <div className="r-entry">
          {dates}
          {body}
        </div>
      ) : (
        <div className="r-entry">
          <div className="r-entry-row">
            {body}
            {cfg.dates === "right" && dates}
          </div>
          {cfg.dates === "below" && <div className="r-meta">{formatPeriod(e.start, e.end)}</div>}
        </div>
      );
    }
    case "course": {
      const c = (section as Extract<Section, { type: "courses" | "certificates" }>).items[block.i!];
      const date = formatYearMonth(c.date);
      return (
        <div className="r-entry">
          {cfg.dates === "left" && <span className="r-dates">{date}</span>}
          <div className="r-entry-row">
            <span>
              <span className="r-entry-title">
                <Txt path={`${ip}.name`} value={c.name} placeholder="Название" />
              </span>
              {c.issuer && (
                <span className="r-meta">
                  {", "}
                  <Txt path={`${ip}.issuer`} value={c.issuer} />
                </span>
              )}
            </span>
            {cfg.dates !== "left" && date && <span className="r-dates">{date}</span>}
          </div>
        </div>
      );
    }
    case "skills": {
      const items = (section as Extract<Section, { type: "skills" }>).items;
      if (cfg.skills === "tags" || (cfg.skills === "inline" && block.column === "side"))
        return (
          <div className="r-tags">
            {items.map((k, i) => (
              <span key={k.id} className="r-tag">
                <Txt path={`${sp}.items.${i}.name`} value={k.name} />
              </span>
            ))}
          </div>
        );
      if (cfg.skills === "list")
        return (
          <div className="r-skills-list">
            {items.map((k, i) => (
              <div key={k.id} className="r-skill-row">
                <Txt path={`${sp}.items.${i}.name`} value={k.name} />
                {k.level && (
                  <span className="r-level" aria-label={`${k.level} из 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <i key={n} className={n <= k.level! ? "on" : ""} />
                    ))}
                  </span>
                )}
              </div>
            ))}
          </div>
        );
      return (
        <p className="r-skills-inline">
          {items.map((k, i) => (
            <React.Fragment key={k.id}>
              {i > 0 && ", "}
              <Txt path={`${sp}.items.${i}.name`} value={k.name} />
            </React.Fragment>
          ))}
        </p>
      );
    }
    case "languages": {
      const items = (section as Extract<Section, { type: "languages" }>).items;
      return (
        <div className="r-lang-wrap">
          {items.map((l, i) => (
            <div key={l.id} className="r-lang">
              <Txt path={`${sp}.items.${i}.name`} value={l.name} />
              <span className="r-meta">{LANG[l.level] ?? l.level}</span>
            </div>
          ))}
        </div>
      );
    }
    case "project": {
      const p = (section as Extract<Section, { type: "projects" }>).items[block.i!];
      return (
        <div className="r-entry">
          {cfg.dates === "left" && <span />}
          <div>
            <span className="r-entry-title">
              <Txt path={`${ip}.name`} value={p.name} placeholder="Проект" />
            </span>
            {p.role && (
              <span className="r-meta">
                {" — "}
                <Txt path={`${ip}.role`} value={p.role} />
              </span>
            )}
            {p.description && (
              <div className="r-custom-text">
                <Txt path={`${ip}.description`} value={p.description} multiline />
              </div>
            )}
            {p.url && <div className="r-meta">{p.url.replace(/^https?:\/\//, "")}</div>}
          </div>
        </div>
      );
    }
    case "reference": {
      const r = (section as Extract<Section, { type: "references" }>).items[block.i!];
      return (
        <div className="r-entry">
          {cfg.dates === "left" && <span />}
          <div>
            <span className="r-entry-title">
              <Txt path={`${ip}.name`} value={r.name} placeholder="Имя" />
            </span>
            <div className="r-meta">{[r.position, r.company].filter(Boolean).join(", ")}</div>
            {r.contact && <div className="r-meta">{r.contact}</div>}
          </div>
        </div>
      );
    }
    case "custom": {
      const c = (section as Extract<Section, { type: "custom" }>).items[block.i!];
      return (
        <div className="r-entry">
          {cfg.dates === "left" && <span />}
          <div>
            {c.title && (
              <span className="r-entry-title">
                <Txt path={`${ip}.title`} value={c.title} />
              </span>
            )}
            <div className="r-custom-text">
              <Txt path={`${ip}.text`} value={c.text} multiline />
            </div>
          </div>
        </div>
      );
    }
  }
}

/* ------------------------------ page ------------------------------ */

function Column({ blocks, resume, cfg, kind }: { blocks: Block[]; resume: Resume; cfg: TemplateConfig; kind: "main" | "side" }) {
  return (
    <div className={cn("r-col", kind === "main" ? "r-main" : "r-side")}>
      {blocks.map((b) => {
        const el = BlockView({ block: b, resume, cfg }) as React.ReactElement<Record<string, unknown>>;
        return React.cloneElement(el, { key: b.id, "data-bid": b.id });
      })}
    </div>
  );
}

function PageFrame({
  resume,
  cfg,
  main,
  side,
  first,
  measure,
  editable,
}: {
  resume: Resume;
  cfg: TemplateConfig;
  main: Block[];
  side: Block[];
  first: boolean;
  measure?: boolean;
  editable?: boolean;
}) {
  const sideCol = cfg.side && <Column blocks={side} resume={resume} cfg={cfg} kind="side" />;
  return (
    <div className={cn("r-page", `tpl-${cfg.id}`, measure && "r-measure", editable && "r-edit")} style={themeVars(resume, cfg)}>
      <div className="r-chrome" />
      {first && <Header resume={resume} cfg={cfg} />}
      <div className="r-cols" data-measure="cols">
        {cfg.side?.position === "left" && sideCol}
        <Column blocks={main} resume={resume} cfg={cfg} kind="main" />
        {cfg.side?.position === "right" && sideCol}
      </div>
    </div>
  );
}

/* ------------------------------ layout hook ------------------------------ */

/** Pages hold block ids only; they are resolved against the current blocks on every render. */
export type Layout = { main: string[][]; side: string[][] };

function measureColumn(col: Element | null, blocks: Block[]): MeasuredBlock[] {
  if (!col) return [];
  const colRect = col.getBoundingClientRect();
  const tops = blocks.map((b) => {
    const el = col.querySelector(`[data-bid="${CSS.escape(b.id)}"]`) as HTMLElement | null;
    return el ? el.getBoundingClientRect().top : colRect.top;
  });
  const lastEl = col.lastElementChild as HTMLElement | null;
  const lastBottom = lastEl
    ? lastEl.getBoundingClientRect().bottom + parseFloat(getComputedStyle(lastEl).marginBottom || "0")
    : colRect.bottom;
  return blocks.map((b, i) => ({
    id: b.id,
    h: Math.max(0, (i + 1 < tops.length ? tops[i + 1] : lastBottom) - tops[i]),
    group: b.group,
    keepWithNext: b.keepWithNext,
  }));
}

/**
 * Lays the resume out on A4 pages: renders every block once in an invisible
 * measuring page, then paginates each column (SPEC §4.3).
 */
export function useResumeLayout(resume: Resume) {
  const cfg = TEMPLATES[resume.templateId] ?? TEMPLATES.classic;
  const blocks = React.useMemo(() => buildBlocks(resume, cfg), [resume, cfg]);
  const ref = React.useRef<HTMLDivElement>(null);
  const [ids, setIds] = React.useState<Layout>(() => ({ main: [blocks.main.map((b) => b.id)], side: [blocks.side.map((b) => b.id)] }));
  const [fontsTick, setFontsTick] = React.useState(0);

  React.useEffect(() => {
    const bump = () => setFontsTick((t) => t + 1);
    document.fonts.addEventListener("loadingdone", bump);
    void document.fonts.ready.then(bump);
    return () => document.fonts.removeEventListener("loadingdone", bump);
  }, []);

  React.useLayoutEffect(() => {
    const page = ref.current?.querySelector(".r-page");
    if (!page) return;
    const style = getComputedStyle(page);
    const contentH = PAGE.h - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - 2;
    const header = page.querySelector('[data-measure="header"]') as HTMLElement | null;
    const headerH = header
      ? header.getBoundingClientRect().height +
        parseFloat(getComputedStyle(header).marginBottom) +
        Math.max(0, parseFloat(getComputedStyle(header).marginTop))
      : 0;
    const cap = { first: contentH - headerH, rest: contentH };
    const main = paginate(measureColumn(page.querySelector(".r-main"), blocks.main), cap);
    const side = cfg.side ? paginate(measureColumn(page.querySelector(".r-side"), blocks.side), cap) : [[]];
    setIds({ main, side });
  }, [blocks, cfg, resume.theme, resume.personal, fontsTick]);

  // Resolve ids against the current blocks: drops removed blocks, picks up new indices after
  // reordering, and puts not-yet-measured blocks on the last page until the next measurement.
  const layout = React.useMemo(() => {
    const resolve = (pages: string[][], col: Block[]) => {
      const byId = new Map(col.map((b) => [b.id, b]));
      const placed = new Set(pages.flat());
      const out = pages.map((p) => p.map((id) => byId.get(id)).filter((b): b is Block => Boolean(b)));
      const fresh = col.filter((b) => !placed.has(b.id));
      if (fresh.length) out[out.length - 1].push(...fresh);
      return out;
    };
    return { main: resolve(ids.main, blocks.main), side: resolve(ids.side, blocks.side) };
  }, [ids, blocks]);
  const pageCount = Math.max(layout.main.length, layout.side.length, 1);
  const measureNode = (
    <div
      ref={ref}
      aria-hidden
      style={{ position: "fixed", left: -10000, top: 0, visibility: "hidden", pointerEvents: "none", contain: "layout" }}
    >
      <PageFrame resume={resume} cfg={cfg} main={blocks.main} side={blocks.side} first measure />
    </div>
  );
  return { cfg, layout, pageCount, measureNode };
}

/* ------------------------------ public components ------------------------------ */

/** All pages of a resume, paginated. Returns page elements for SheetViewport / print. */
export function useResumePages(
  resume: Resume,
  opts: {
    editable?: boolean;
    commit?: EditCtx["commit"];
    onFocusPath?: EditCtx["onFocusPath"];
    moveSection?: EditCtx["moveSection"];
    highlights?: Highlights;
  } = {},
) {
  const { cfg, layout, pageCount, measureNode } = useResumeLayout(resume);
  const edit = React.useMemo(
    () => ({ editable: !!opts.editable, commit: opts.commit, onFocusPath: opts.onFocusPath, moveSection: opts.moveSection }),
    [opts.editable, opts.commit, opts.onFocusPath, opts.moveSection],
  );
  const pages = Array.from({ length: pageCount }, (_, i) => (
    <Highlight.Provider key={i} value={opts.highlights}>
      <Edit.Provider value={edit}>
        <PageFrame
          resume={resume}
          cfg={cfg}
          main={layout.main[i] ?? []}
          side={layout.side[i] ?? []}
          first={i === 0}
          editable={opts.editable}
        />
      </Edit.Provider>
    </Highlight.Provider>
  ));
  const printPages = Array.from({ length: pageCount }, (_, i) => (
    <PageFrame key={i} resume={resume} cfg={cfg} main={layout.main[i] ?? []} side={layout.side[i] ?? []} first={i === 0} />
  ));
  return { pages, printPages, pageCount, measureNode };
}

/** First page only, no pagination — for thumbnails (dashboard, template gallery). Scales to container width. */
export function ResumeThumb({ resume, templateId, className }: { resume: Resume; templateId?: Resume["templateId"]; className?: string }) {
  const r = templateId && templateId !== resume.templateId ? withTemplate(resume, templateId) : resume;
  const cfg = TEMPLATES[r.templateId] ?? TEMPLATES.classic;
  const blocks = buildBlocks(r, cfg);
  const wrap = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / PAGE.w));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      ref={wrap}
      className={cn("sheet-scope relative aspect-[210/297] w-full overflow-hidden rounded-paper shadow-sheet", className)}
      style={{ background: r.theme.palette.background }}
      aria-hidden
    >
      {scale > 0 && (
        <div className="absolute top-0 left-0 origin-top-left" style={{ transform: `scale(${scale})` }}>
          <PageFrame resume={r} cfg={cfg} main={blocks.main} side={blocks.side} first />
        </div>
      )}
    </div>
  );
}

/** Switch template and adopt its default fonts and palette. */
export function withTemplate(resume: Resume, templateId: Resume["templateId"]): Resume {
  const d = TEMPLATES[templateId].defaults;
  return {
    ...resume,
    templateId,
    theme: {
      ...resume.theme,
      fontHeading: d.fontHeading,
      fontBody: d.fontBody,
      palette: { ...d.palette, background: resume.theme.palette.background },
    },
  };
}
