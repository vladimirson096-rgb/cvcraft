import type { Resume, SectionType } from "@/lib/schema/resume";
import type { TemplateConfig } from "@/lib/templates";

// A resume flattened into small layout blocks that the paginator can place (SPEC §4.3).

export type BlockKind =
  | "contacts"
  | "summary"
  | "section-title"
  | "exp-head"
  | "bullet"
  | "edu"
  | "course"
  | "skills"
  | "languages"
  | "project"
  | "reference"
  | "custom";

export type Block = {
  id: string;
  kind: BlockKind;
  column: "main" | "side";
  group?: string;
  keepWithNext?: boolean;
  /** Index into resume.sections */
  s?: number;
  /** Index into section.items */
  i?: number;
  /** Bullet index and list */
  b?: number;
  list?: "duties" | "achievements";
};

const ITEM_KIND: Partial<Record<SectionType, BlockKind>> = {
  education: "edu",
  courses: "course",
  certificates: "course",
  projects: "project",
  references: "reference",
  custom: "custom",
};

export function buildBlocks(resume: Resume, cfg: TemplateConfig): { main: Block[]; side: Block[] } {
  const main: Block[] = [];
  const side: Block[] = [];
  const sideSet = new Set(cfg.side?.sections ?? []);

  if (cfg.side?.contacts) side.push({ id: "contacts", kind: "contacts", column: "side", group: "contacts" });
  if (resume.summary.trim()) {
    if (cfg.summaryTitle) main.push({ id: "summary-title", kind: "section-title", column: "main", keepWithNext: true });
    main.push({ id: "summary", kind: "summary", column: "main" });
  }

  resume.sections.forEach((section, s) => {
    if (section.hidden || section.items.length === 0) return;
    const column = sideSet.has(section.type) ? "side" : "main";
    const out = column === "side" ? side : main;
    out.push({ id: `t-${section.id}`, kind: "section-title", column, s, keepWithNext: true });

    if (section.type === "skills") return void out.push({ id: `k-${section.id}`, kind: "skills", column, s, group: section.id });
    if (section.type === "languages") return void out.push({ id: `l-${section.id}`, kind: "languages", column, s, group: section.id });

    if (section.type === "experience") {
      section.items.forEach((item, i) => {
        const group = item.id;
        out.push({ id: `h-${item.id}`, kind: "exp-head", column, s, i, group, keepWithNext: item.duties.length + item.achievements.length > 0 });
        (["duties", "achievements"] as const).forEach((list) =>
          item[list].forEach((text, b) => {
            if (text.trim()) out.push({ id: `b-${item.id}-${list}-${b}`, kind: "bullet", column, s, i, b, list, group });
          }),
        );
      });
      return;
    }

    const kind = ITEM_KIND[section.type] ?? "custom";
    section.items.forEach((item, i) => out.push({ id: `i-${item.id}`, kind, column, s, i, group: item.id }));
  });

  return { main, side };
}
