import { z } from "zod";

// Vacancy and its analysis (SPEC §5.5). Score is computed deterministically on the server.
export const Requirement = z.object({
  id: z.string(),
  text: z.string(),
  kind: z.enum(["must", "nice"]),
  category: z.enum(["skill", "experience", "education", "language", "other"]),
  status: z.enum(["matched", "partial", "missing"]),
  evidence: z.array(z.object({ path: z.string(), quote: z.string() })).optional(),
});
export type Requirement = z.infer<typeof Requirement>;

export const VacancyAnalysis = z.object({
  title: z.string(),
  company: z.string().optional(),
  score: z.number().min(0).max(100),
  requirements: z.array(Requirement),
  ats: z.array(z.object({ id: z.string(), severity: z.enum(["high", "medium", "low"]), text: z.string() })),
  keywords: z.array(z.object({ word: z.string(), inResume: z.boolean() })),
});
export type VacancyAnalysis = z.infer<typeof VacancyAnalysis>;

export const Vacancy = z.object({
  id: z.string(),
  projectId: z.string(),
  title: z.string(),
  company: z.string().optional(),
  text: z.string(),
  source: z.enum(["text", "pdf", "docx"]),
  analysis: VacancyAnalysis.optional(),
  trainerUrl: z.string().optional(),
  createdAt: z.number(),
});
export type Vacancy = z.infer<typeof Vacancy>;
