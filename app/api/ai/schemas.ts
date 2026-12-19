import { z } from "zod";
import { ResumeInput } from "@/lib/ai/tasks";

// Request bodies of the AI Route Handlers (SPEC §5.3).
const lang = z.enum(["ru", "en", "uz"]);
const tone = z.enum(["business", "confident", "friendly", "concise"]);
const vacancyText = z.string().trim().min(30, "Вставьте текст вакансии целиком").max(20_000);

export const ImproveBody = z.object({
  resume: ResumeInput,
  mode: z.enum(["improve", "fix", "tone"]),
  tone: tone.optional(),
  paths: z.array(z.string()).max(200).optional(),
});
export const TranslateBody = z.object({ resume: ResumeInput, target: lang });
export const CoverLetterBody = z.object({
  resume: ResumeInput,
  vacancyText,
  tone: tone.default("business"),
  length: z.enum(["short", "medium"]).default("medium"),
});
export const AnalyzeBody = z.object({ resume: ResumeInput, vacancyText });
export const AdaptBody = z.object({ resume: ResumeInput, vacancyText, missing: z.array(z.string()).max(50).default([]) });
export const ParseBody = z.object({ text: z.string().trim().min(50, "Слишком мало текста для резюме").max(60_000) });
