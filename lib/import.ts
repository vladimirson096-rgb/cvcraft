import { nanoid } from "nanoid";
import type { ParsedResume } from "@/lib/ai/tasks";
import { DEFAULT_THEME, SECTION_TITLES, type Resume, type Section } from "@/lib/schema/resume";

// AI-parsed resume (/api/ai/parse-resume) → our Resume model (TASKS 12.2).

const YM = /^\d{4}-(0[1-9]|1[0-2])$/;
const ym = (v?: string) => (v === "present" ? "present" : v && YM.test(v) ? v : undefined);
const LEVELS = new Set(["A1", "A2", "B1", "B2", "C1", "C2", "native"]);
const LINK_TYPES = new Set(["linkedin", "telegram", "github", "site", "behance", "other"]);

export function parsedToResume(p: ParsedResume, projectId: string): Resume {
  const sec = <T extends Section["type"]>(type: T, items: unknown[]): Section | null =>
    items.length ? ({ id: nanoid(), type, title: SECTION_TITLES[type], hidden: false, items: items.map((x) => ({ id: nanoid(), ...(x as object) })) } as Section) : null;

  const sections = [
    sec("experience", p.experience.map((e) => ({ ...e, start: ym(e.start), end: ym(e.end) }))),
    sec("education", p.education.map((e) => ({ ...e, start: ym(e.start), end: ym(e.end) }))),
    sec("courses", p.courses.map((c) => ({ ...c, date: ym(c.date) }))),
    sec("certificates", p.certificates.map((c) => ({ ...c, date: ym(c.date) }))),
    sec("skills", p.skills.filter(Boolean).map((name) => ({ name }))),
    sec("languages", p.languages.map((l) => ({ name: l.name, level: LEVELS.has(l.level ?? "") ? l.level : "B1" }))),
    sec("projects", p.projects.map((x) => ({ ...x, tags: [] }))),
  ].filter((s): s is Section => Boolean(s));

  return {
    id: nanoid(),
    projectId,
    name: "Импорт",
    locale: "ru",
    personal: {
      fullName: p.personal.fullName ?? "",
      title: p.personal.title ?? "",
      city: p.personal.city,
      email: p.personal.email,
      phone: p.personal.phone,
      links: (p.personal.links ?? []).map((l) => ({ type: (LINK_TYPES.has(l.type) ? l.type : "other") as Resume["personal"]["links"][number]["type"], url: l.url, label: l.url.replace(/^https?:\/\//, "") })),
    },
    summary: p.summary ?? "",
    sections,
    theme: DEFAULT_THEME,
    templateId: "classic",
    updatedAt: Date.now(),
  };
}
