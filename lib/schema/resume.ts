import { z } from "zod";

// Resume data model — SPEC §3.1. Shared by the client, Route Handlers and LLM structured output.

export const YearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Формат ГГГГ-ММ");
export type YearMonth = z.infer<typeof YearMonth>;

export const AssetRef = z.object({ assetId: z.string(), crop: z.enum(["circle", "square"]).default("square") });

export const LinkType = z.enum(["linkedin", "telegram", "github", "site", "behance", "other"]);
export const PersonalLink = z.object({ type: LinkType, url: z.string(), label: z.string().optional() });

export const Personal = z.object({
  photo: AssetRef.optional(),
  fullName: z.string().default(""),
  title: z.string().default(""),
  city: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  links: z.array(PersonalLink).default([]),
});

const id = z.string().min(1);

export const ExperienceItem = z.object({
  id,
  company: z.string().default(""),
  position: z.string().default(""),
  city: z.string().optional(),
  start: YearMonth.optional(),
  end: z.union([YearMonth, z.literal("present")]).optional(),
  duties: z.array(z.string()).default([]),
  achievements: z.array(z.string()).default([]),
});

export const EducationItem = z.object({
  id,
  institution: z.string().default(""),
  degree: z.string().optional(),
  field: z.string().optional(),
  start: YearMonth.optional(),
  end: z.union([YearMonth, z.literal("present")]).optional(),
  details: z.string().optional(),
});

export const CourseItem = z.object({ id, name: z.string().default(""), issuer: z.string().optional(), date: YearMonth.optional(), url: z.string().optional() });

export const SkillItem = z.object({
  id,
  name: z.string().default(""),
  level: z.number().int().min(1).max(5).optional(),
  group: z.enum(["hard", "soft", "tools"]).optional(),
});

export const LanguageLevel = z.enum(["A1", "A2", "B1", "B2", "C1", "C2", "native"]);
export const LanguageItem = z.object({ id, name: z.string().default(""), level: LanguageLevel.default("B1") });

export const ProjectItem = z.object({
  id,
  name: z.string().default(""),
  role: z.string().optional(),
  description: z.string().default(""),
  url: z.string().optional(),
  cover: AssetRef.optional(),
  tags: z.array(z.string()).default([]),
});

export const ReferenceItem = z.object({ id, name: z.string().default(""), position: z.string().optional(), company: z.string().optional(), contact: z.string().optional() });

export const CustomItem = z.object({ id, title: z.string().optional(), text: z.string().default("") });

const sectionBase = { id, title: z.string(), hidden: z.boolean().default(false) };

export const Section = z.discriminatedUnion("type", [
  z.object({ ...sectionBase, type: z.literal("experience"), items: z.array(ExperienceItem) }),
  z.object({ ...sectionBase, type: z.literal("education"), items: z.array(EducationItem) }),
  z.object({ ...sectionBase, type: z.literal("courses"), items: z.array(CourseItem) }),
  z.object({ ...sectionBase, type: z.literal("certificates"), items: z.array(CourseItem) }),
  z.object({ ...sectionBase, type: z.literal("skills"), items: z.array(SkillItem) }),
  z.object({ ...sectionBase, type: z.literal("languages"), items: z.array(LanguageItem) }),
  z.object({ ...sectionBase, type: z.literal("projects"), items: z.array(ProjectItem) }),
  z.object({ ...sectionBase, type: z.literal("references"), items: z.array(ReferenceItem) }),
  z.object({ ...sectionBase, type: z.literal("custom"), items: z.array(CustomItem) }),
]);
export type Section = z.infer<typeof Section>;
export type SectionType = Section["type"];

export const TemplateId = z.enum(["classic", "minimal", "corporate", "creative", "tech"]);
export type TemplateId = z.infer<typeof TemplateId>;

export const Theme = z.object({
  palette: z.object({ primary: z.string(), accent: z.string(), text: z.string(), muted: z.string(), background: z.string() }),
  fontHeading: z.string(),
  fontBody: z.string(),
  baseSize: z.number().min(9).max(12),
  lineHeight: z.number().min(1.2).max(1.7),
  pageMargin: z.number().min(10).max(25),
  sectionGap: z.number().min(2).max(10),
});
export type Theme = z.infer<typeof Theme>;

export const Resume = z.object({
  id,
  projectId: id,
  name: z.string(),
  locale: z.enum(["ru", "en", "uz"]).default("ru"),
  vacancyId: z.string().optional(),
  personal: Personal,
  summary: z.string().default(""),
  sections: z.array(Section),
  theme: Theme,
  templateId: TemplateId,
  updatedAt: z.number(),
});
export type Resume = z.infer<typeof Resume>;
export type ExperienceItem = z.infer<typeof ExperienceItem>;
export type SkillItem = z.infer<typeof SkillItem>;

export const SECTION_TITLES: Record<SectionType, string> = {
  experience: "Опыт работы",
  education: "Образование",
  courses: "Курсы",
  certificates: "Сертификаты",
  skills: "Навыки",
  languages: "Языки",
  projects: "Проекты",
  references: "Рекомендации",
  custom: "Дополнительно",
};

export const DEFAULT_THEME: Theme = {
  palette: { primary: "#1f3a8a", accent: "#2343c8", text: "#18202b", muted: "#5b6573", background: "#ffffff" },
  fontHeading: "pt-serif",
  fontBody: "pt-serif",
  baseSize: 10.5,
  lineHeight: 1.4,
  pageMargin: 16,
  sectionGap: 5,
};
