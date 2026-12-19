"use client";

import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type ParagraphChild,
} from "docx";
import type { Resume, Section } from "@/lib/schema/resume";
import { TEMPLATES } from "@/lib/templates";
import { DOCX_FALLBACK, type FontId } from "@/lib/fonts";
import { formatPeriod, formatYearMonth } from "@/lib/format";
import { db } from "@/lib/db/local";

// Editable Word export (SPEC §6.2). Real paragraphs, list numbering and Word styles,
// two-column templates become a borderless table. Fonts fall back to ones every Word has.

const MM = 56.6929; // twips per mm
const hex = (c: string) => c.replace("#", "").toUpperCase();
const LANG: Record<string, string> = { native: "родной" };

function contactLine(r: Resume) {
  const p = r.personal;
  return [p.city, p.email, p.phone, ...p.links.map((l) => l.label || l.url)].filter(Boolean).join("   |   ");
}

async function photoRun(r: Resume, sizeMm: number) {
  const id = r.personal.photo?.assetId;
  if (!id) return undefined;
  const asset = await db.assets.get(id);
  if (!asset) return undefined;
  const px = Math.round(sizeMm * 3.78);
  return new ImageRun({ type: "jpg", data: new Uint8Array(await asset.blob.arrayBuffer()), transformation: { width: px, height: px } });
}

function sectionParagraphs(r: Resume, section: Section, color: { primary: string; muted: string }, onDark = false): Paragraph[] {
  const muted = onDark ? "E6EAF5" : hex(color.muted);
  const out: Paragraph[] = [new Paragraph({ text: section.title, heading: "Heading2", run: onDark ? { color: "FFFFFF" } : undefined } as never)];
  const line = (children: ParagraphChild[], opts: { after?: number; bullet?: boolean } = {}) =>
    new Paragraph({ children, spacing: { after: opts.after ?? 40 }, numbering: opts.bullet ? { reference: "bullets", level: 0 } : undefined });

  switch (section.type) {
    case "experience":
      for (const e of section.items) {
        out.push(
          line([new TextRun({ text: e.position, bold: true }), new TextRun({ text: [e.company, e.city].filter(Boolean).join(", ") ? `, ${[e.company, e.city].filter(Boolean).join(", ")}` : "" })], { after: 0 }),
          line([new TextRun({ text: formatPeriod(e.start, e.end), color: muted, size: 18 })]),
        );
        for (const t of [...e.duties, ...e.achievements].filter((x) => x.trim())) out.push(line([new TextRun(t)], { bullet: true, after: 20 }));
      }
      break;
    case "education":
      for (const e of section.items)
        out.push(
          line([new TextRun({ text: e.institution, bold: true })], { after: 0 }),
          line([new TextRun({ text: [[e.degree, e.field].filter(Boolean).join(", "), formatPeriod(e.start, e.end)].filter(Boolean).join(" · "), color: muted, size: 18 })]),
        );
      break;
    case "courses":
    case "certificates":
      for (const c of section.items) out.push(line([new TextRun({ text: c.name, bold: true }), new TextRun({ text: [c.issuer, formatYearMonth(c.date)].filter(Boolean).map((x) => `, ${x}`).join(""), color: muted })]));
      break;
    case "skills":
      if (onDark || TEMPLATES[r.templateId].skills === "list") for (const k of section.items) out.push(line([new TextRun(k.name)], { after: 20 }));
      else out.push(line([new TextRun(section.items.map((k) => k.name).join(", "))]));
      break;
    case "languages":
      for (const l of section.items) out.push(line([new TextRun(`${l.name} — ${LANG[l.level] ?? l.level}`)], { after: 20 }));
      break;
    case "projects":
      for (const p of section.items)
        out.push(line([new TextRun({ text: p.name, bold: true }), new TextRun(p.role ? ` — ${p.role}` : "")], { after: 0 }), line([new TextRun(p.description)]), ...(p.url ? [line([new TextRun({ text: p.url, color: muted })])] : []));
      break;
    case "references":
      for (const x of section.items) out.push(line([new TextRun({ text: x.name, bold: true }), new TextRun({ text: [x.position, x.company, x.contact].filter(Boolean).map((v) => `, ${v}`).join(""), color: muted })]));
      break;
    case "custom":
      for (const c of section.items) out.push(...(c.title ? [line([new TextRun({ text: c.title, bold: true })], { after: 0 })] : []), ...c.text.split("\n").map((t) => line([new TextRun(t)])));
      break;
  }
  return out;
}

function baseDoc(r: Resume, children: (Paragraph | Table)[]) {
  const t = r.theme;
  const body = DOCX_FALLBACK[t.fontBody as FontId] ?? "Arial";
  const head = DOCX_FALLBACK[t.fontHeading as FontId] ?? body;
  const size = Math.round(t.baseSize * 2); // half-points
  return new Document({
    creator: "CVcraft",
    title: `${r.personal.fullName} — ${r.personal.title}`,
    styles: {
      default: { document: { run: { font: body, size, color: hex(t.palette.text) }, paragraph: { spacing: { line: Math.round(240 * t.lineHeight) } } } },
      paragraphStyles: [
        { id: "Title", name: "Title", run: { font: head, size: size * 2.2, bold: true, color: hex(t.palette.text) }, paragraph: { spacing: { after: 40 } } },
        { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", run: { font: head, size: Math.round(size * 1.2), bold: true, color: hex(t.palette.primary) }, paragraph: { spacing: { before: Math.round(t.sectionGap * MM), after: 80 }, keepNext: true } },
      ],
    },
    numbering: { config: [{ reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 280, hanging: 200 } } } }] }] },
    sections: [{ properties: { page: { size: { width: 210 * MM, height: 297 * MM }, margin: { top: t.pageMargin * MM, bottom: t.pageMargin * MM, left: t.pageMargin * MM, right: t.pageMargin * MM } } }, children }],
  });
}

/** Resume → .docx Blob. */
export async function resumeDocx(r: Resume): Promise<Blob> {
  const cfg = TEMPLATES[r.templateId];
  const colors = { primary: r.theme.palette.primary, muted: r.theme.palette.muted };
  const photo = await photoRun(r, 28);
  const header: Paragraph[] = [
    ...(photo ? [new Paragraph({ children: [photo], spacing: { after: 80 } })] : []),
    new Paragraph({ text: r.personal.fullName, style: "Title" }),
    new Paragraph({ children: [new TextRun({ text: r.personal.title, color: hex(r.theme.palette.accent), size: Math.round(r.theme.baseSize * 2.4) })], spacing: { after: 60 } }),
  ];
  const contacts = new Paragraph({ children: [new TextRun({ text: contactLine(r), color: hex(r.theme.palette.muted), size: Math.round(r.theme.baseSize * 1.8) })], spacing: { after: 160 } });
  const summary = r.summary.trim() ? [...(cfg.summaryTitle ? [new Paragraph({ text: cfg.summaryTitle, heading: "Heading2" } as never)] : []), new Paragraph({ text: r.summary, spacing: { after: 120 } })] : [];
  const visible = r.sections.filter((s) => !s.hidden && s.items.length);

  if (!cfg.side) {
    const children = [...header, contacts, ...summary, ...visible.flatMap((s) => sectionParagraphs(r, s, colors))];
    return Packer.toBlob(baseDoc(r, children));
  }

  const sideTypes = new Set(cfg.side.sections);
  const dark = r.templateId === "creative";
  const sideParas = [
    ...(cfg.side.contacts ? contactLine(r).split("   |   ").map((c) => new Paragraph({ children: [new TextRun({ text: c, color: dark ? "FFFFFF" : undefined, size: Math.round(r.theme.baseSize * 1.8) })], spacing: { after: 40 } })) : []),
    ...visible.filter((s) => sideTypes.has(s.type)).flatMap((s) => sectionParagraphs(r, s, colors, dark)),
  ];
  const mainParas = [...summary, ...visible.filter((s) => !sideTypes.has(s.type)).flatMap((s) => sectionParagraphs(r, s, colors))];
  const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const contentMm = 210 - 2 * r.theme.pageMargin;
  const sideMm = cfg.side.widthMm;
  const sideCell = new TableCell({
    width: { size: sideMm * MM, type: WidthType.DXA },
    children: sideParas.length ? sideParas : [new Paragraph("")],
    shading: dark ? { type: ShadingType.CLEAR, fill: hex(r.theme.palette.primary), color: "auto" } : undefined,
    margins: { left: 120, right: 120, top: 120, bottom: 120 },
  });
  const mainCell = new TableCell({ width: { size: (contentMm - sideMm) * MM, type: WidthType.DXA }, children: mainParas.length ? mainParas : [new Paragraph("")], margins: { left: 160, right: 160 } });
  const table = new Table({
    width: { size: contentMm * MM, type: WidthType.DXA },
    columnWidths: cfg.side.position === "left" ? [sideMm * MM, (contentMm - sideMm) * MM] : [(contentMm - sideMm) * MM, sideMm * MM],
    borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
    rows: [new TableRow({ children: cfg.side.position === "left" ? [sideCell, mainCell] : [mainCell, sideCell] })],
  });
  return Packer.toBlob(baseDoc(r, [...header, ...(cfg.headerContacts ? [contacts] : [new Paragraph({ text: "", spacing: { after: 120 } })]), table]));
}

/** Cover letter → .docx Blob. */
export async function letterDocx(r: Resume, letter: string): Promise<Blob> {
  const children = [
    new Paragraph({ children: [new TextRun({ text: r.personal.fullName, bold: true })] }),
    new Paragraph({ children: [new TextRun({ text: contactLine(r), color: hex(r.theme.palette.muted) })], spacing: { after: 300 } }),
    ...letter.split(/\n{2,}/).map((p) => new Paragraph({ text: p.trim(), spacing: { after: 160 } })),
  ];
  return Packer.toBlob(baseDoc(r, children));
}
