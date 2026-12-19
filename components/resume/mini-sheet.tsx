import * as React from "react";
import type { Resume } from "@/lib/schema/resume";
import { FONTS, type FontId } from "@/lib/fonts";
import { formatPeriod } from "@/lib/format";
import { cn } from "@/lib/utils";

// A4 at 96 dpi
export const A4_PX = { width: 794, height: 1123 } as const;

/**
 * Simplified one-column render of a resume for thumbnails and the home page.
 * The real templates (Step 4) replace this inside the editor; this stays for cards.
 */
export function MiniSheet({
  resume,
  highlights = [],
  animateHighlights,
  className,
}: {
  resume: Resume;
  /** Terms painted with the marker (case-insensitive substring match). */
  highlights?: string[];
  animateHighlights?: boolean;
  className?: string;
}) {
  const { personal, theme } = resume;
  // Everything inside is sized in em off one font-size expressed in container units,
  // so the sheet scales with whatever width its parent gives it (no JS measuring).
  const basePx = theme.baseSize * 1.333;
  const u = (px: number) => `${(px / basePx).toFixed(4)}em`;
  const body = FONTS[theme.fontBody as FontId]?.stack ?? FONTS["pt-serif"].stack;
  const heading = FONTS[theme.fontHeading as FontId]?.stack ?? body;
  const visible = resume.sections.filter((s) => !s.hidden);
  const isEmpty = !personal.fullName && !resume.summary && visible.every((s) => s.items.length === 0);
  let markIndex = 0;

  const mark = (text: string) => {
    if (!highlights.length) return text;
    const re = new RegExp(`(${highlights.map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
    return text.split(re).map((part, i) =>
      i % 2 === 1 ? (
        <mark
          key={i}
          className={cn("marker", animateHighlights && "marker-draw")}
          style={animateHighlights ? ({ "--draw-delay": `${600 + markIndex++ * 260}ms` } as React.CSSProperties) : undefined}
        >
          {part}
        </mark>
      ) : (
        part
      ),
    );
  };

  return (
    <div
      className={cn(
        "sheet-scope relative aspect-[210/297] w-full overflow-hidden rounded-paper bg-white shadow-sheet [container-type:inline-size]",
        className,
      )}
      aria-hidden
    >
      <div
        style={{
          height: "100%",
          padding: u(theme.pageMargin * 3.78),
          fontFamily: body,
          fontSize: `${((basePx / A4_PX.width) * 100).toFixed(4)}cqw`,
          lineHeight: theme.lineHeight,
          color: theme.palette.text,
        }}
      >
        {isEmpty ? (
          <div className="flex flex-col" style={{ gap: u(16) }}>
            <div className="w-2/3 bg-[#e3e7eb]" style={{ height: u(34) }} />
            <div className="w-1/2 bg-[#e9ecef]" style={{ height: u(18) }} />
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex flex-col" style={{ gap: u(10), marginTop: u(22) }}>
                <div className="w-1/4 bg-[#e3e7eb]" style={{ height: u(18) }} />
                <div className="w-full bg-[#eef0f3]" style={{ height: u(12) }} />
                <div className="w-5/6 bg-[#eef0f3]" style={{ height: u(12) }} />
              </div>
            ))}
          </div>
        ) : (
          <>
            <header style={{ borderBottom: `${u(1.5)} solid ${theme.palette.text}`, paddingBottom: u(14), marginBottom: u(18) }}>
              <div style={{ fontFamily: heading, fontSize: "2.3em", fontWeight: 700, lineHeight: 1.1 }}>
                {personal.fullName || "Имя Фамилия"}
              </div>
              <div style={{ fontSize: "1.2em", color: theme.palette.accent, marginTop: u(6) }}>{personal.title}</div>
              <div style={{ color: theme.palette.muted, marginTop: u(8), fontSize: "0.92em" }}>
                {[personal.city, personal.email, personal.phone, ...personal.links.map((l) => l.label ?? l.url)]
                  .filter(Boolean)
                  .join("   ·   ")}
              </div>
            </header>
            {resume.summary && <p style={{ marginBottom: u(18) }}>{mark(resume.summary)}</p>}
            {visible.map((section) => (
              <section key={section.id} style={{ marginBottom: u(theme.sectionGap * 3.78) }}>
                <h3
                  style={{
                    fontFamily: heading,
                    fontSize: "1.25em",
                    fontWeight: 700,
                    color: theme.palette.primary,
                    marginBottom: u(8),
                    letterSpacing: 0,
                  }}
                >
                  {section.title}
                </h3>
                {section.type === "experience" &&
                  section.items.map((e) => (
                    <div key={e.id} style={{ marginBottom: u(12) }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: u(16) }}>
                        <strong>
                          {e.position}, {e.company}
                        </strong>
                        <span style={{ color: theme.palette.muted, whiteSpace: "nowrap" }}>{formatPeriod(e.start, e.end)}</span>
                      </div>
                      <ul style={{ paddingLeft: u(18), listStyle: "disc", marginTop: u(4) }}>
                        {[...e.duties, ...e.achievements].map((t, i) => (
                          <li key={i}>{mark(t)}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                {section.type === "education" &&
                  section.items.map((e) => (
                    <div key={e.id} style={{ display: "flex", justifyContent: "space-between", gap: u(16) }}>
                      <span>
                        <strong>{e.institution}</strong>
                        {e.degree ? `, ${e.degree}` : ""}
                        {e.field ? ` — ${e.field}` : ""}
                      </span>
                      <span style={{ color: theme.palette.muted, whiteSpace: "nowrap" }}>{formatPeriod(e.start, e.end)}</span>
                    </div>
                  ))}
                {section.type === "skills" && (
                  <p>
                    {section.items.map((k, i) => (
                      <React.Fragment key={k.id}>
                        {i > 0 && ", "}
                        {mark(k.name)}
                      </React.Fragment>
                    ))}
                  </p>
                )}
                {section.type === "languages" && (
                  <p>{section.items.map((l) => `${l.name} — ${l.level === "native" ? "родной" : l.level}`).join(", ")}</p>
                )}
                {!["experience", "education", "skills", "languages"].includes(section.type) && section.items.length > 0 && (
                  <p style={{ color: theme.palette.muted }}>{section.items.length} записей</p>
                )}
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
