import "server-only";
import { z } from "zod";
import { Resume } from "@/lib/schema/resume";
import { Requirement } from "@/lib/schema/vacancy";
import { getAt } from "@/lib/path";
import { callAI, type Preference } from "./router";
import { corpus, flattenText } from "./fields";
import { guardChanges, type FieldChange } from "./guard";
import { styleIssues } from "./style";
import { matchScore, verifyEvidence } from "./score";
import * as P from "./prompts";

// Task implementations used by the Route Handlers. Inputs are validated by the routes.

export const ResumeInput = Resume.pick({ personal: true, summary: true, sections: true, locale: true });
type ResumeIn = z.infer<typeof ResumeInput>;

const Changes = z.object({ changes: z.array(z.object({ path: z.string(), after: z.string(), reason: z.string().default("") })).max(200) });

/** Keep only real edits to existing text fields; add `before`; run the guard. */
function finalize(resume: ResumeIn, raw: z.infer<typeof Changes>["changes"], scope: Set<string> | null, guardOpts?: { cyrillicNames?: boolean }): FieldChange[] {
  const seen = new Set<string>();
  const changes = raw
    .filter((c) => (!scope || scope.has(c.path)) && !seen.has(c.path) && seen.add(c.path))
    .map((c) => ({ path: c.path, before: getAt(resume, c.path), after: c.after.trim(), reason: c.reason }))
    .filter((c): c is { path: string; before: string; after: string; reason: string } => typeof c.before === "string" && c.after !== "" && c.after !== c.before.trim());
  // stock phrases the model added (not ones the user already had) become a visible note in the review
  return guardChanges(changes, corpus(resume), guardOpts).map((c) => {
    const before = new Set(styleIssues(c.before));
    const notes = styleIssues(c.after).filter((n) => !before.has(n));
    return notes.length ? { ...c, styleNotes: notes } : c;
  });
}

export async function improve(input: { resume: ResumeIn; mode: "improve" | "fix" | "tone"; tone?: P.Tone; paths?: string[] }, pref: Preference) {
  const fields = flattenText(input.resume).filter((f) => !input.paths || input.paths.some((p) => f.path === p || f.path.startsWith(`${p}.`)));
  if (!fields.length) return { changes: [], provider: null };
  const r = await callAI({ system: P.improvePrompt(input.mode, input.tone, input.resume.locale), user: JSON.stringify({ fields }), schema: Changes }, { preference: pref });
  return { changes: finalize(input.resume, r.data.changes, new Set(fields.map((f) => f.path))), provider: r.provider, fallback: r.fallback };
}

export async function translate(input: { resume: ResumeIn; target: P.Lang }, pref: Preference) {
  const fields = flattenText(input.resume);
  const r = await callAI({ system: P.translatePrompt(input.target), user: JSON.stringify({ fields }), schema: Changes, temperature: 0.2 }, { preference: pref });
  // translations change wording completely — only numbers and Latin names are checked
  return { changes: finalize(input.resume, r.data.changes, new Set(fields.map((f) => f.path)), { cyrillicNames: false }), provider: r.provider, fallback: r.fallback };
}

export async function coverLetter(input: { resume: ResumeIn; vacancyText: string; tone: P.Tone; length: "short" | "medium" }, pref: Preference) {
  const r = await callAI(
    { system: P.coverLetterPrompt(input.tone, input.length), user: JSON.stringify({ resume: flattenText(input.resume), vacancy: input.vacancyText }), schema: z.object({ letter: z.string().min(20) }), temperature: 0.5 },
    { preference: pref },
  );
  const { newEntities } = await import("./guard");
  const fresh = newEntities(r.data.letter, `${corpus(input.resume)}\n${input.vacancyText}`);
  const stock = styleIssues(r.data.letter);
  const warnings = [...(fresh.length ? [`Проверьте факты: ${fresh.join(", ")}`] : []), ...(stock.length ? [`Звучит шаблонно: ${stock.join(", ")}`] : [])];
  return { letter: r.data.letter, warnings, provider: r.provider, fallback: r.fallback };
}

const Analysis = z.object({
  title: z.string().default(""),
  company: z.string().optional(),
  requirements: z.array(Requirement.extend({ evidence: z.array(z.object({ path: z.string(), quote: z.string() })).default([]) })).max(30),
  ats: z.array(z.object({ id: z.string(), severity: z.enum(["high", "medium", "low"]), text: z.string() })).max(15).default([]),
  keywords: z.array(z.object({ word: z.string(), inResume: z.boolean() })).max(40).default([]),
});

export async function analyzeVacancy(input: { resume: ResumeIn; vacancyText: string }, pref: Preference) {
  const r = await callAI(
    { system: P.analyzeVacancyPrompt(), user: JSON.stringify({ resume: flattenText(input.resume), vacancy: input.vacancyText }), schema: Analysis, temperature: 0.1 },
    { preference: pref },
  );
  const requirements = verifyEvidence(input.resume, r.data.requirements);
  const text = corpus(input.resume).toLowerCase();
  const keywords = r.data.keywords.map((k) => ({ word: k.word, inResume: text.includes(k.word.toLowerCase()) }));
  return { ...r.data, requirements, keywords, score: matchScore(requirements), provider: r.provider, fallback: r.fallback };
}

export async function adapt(input: { resume: ResumeIn; vacancyText: string; missing: string[] }, pref: Preference) {
  const fields = flattenText(input.resume);
  const r = await callAI(
    {
      system: P.adaptPrompt(),
      user: JSON.stringify({ fields, vacancy: input.vacancyText, missing: input.missing }),
      schema: Changes.extend({ sectionOrder: z.array(z.string()).optional() }),
    },
    { preference: pref },
  );
  // vacancy text is NOT a source: copying a missing skill from it must be flagged
  const changes = finalize(input.resume, r.data.changes, new Set(fields.map((f) => f.path)));
  const ids = new Set(input.resume.sections.map((s) => s.id));
  const order = r.data.sectionOrder?.filter((id) => ids.has(id));
  return { changes, sectionOrder: order && order.length === ids.size ? order : undefined, provider: r.provider, fallback: r.fallback };
}

const Parsed = z.object({
  personal: z.object({ fullName: z.string().optional(), title: z.string().optional(), city: z.string().optional(), email: z.string().optional(), phone: z.string().optional(), links: z.array(z.object({ type: z.string(), url: z.string() })).optional() }).default({}),
  summary: z.string().optional(),
  experience: z.array(z.object({ company: z.string().default(""), position: z.string().default(""), city: z.string().optional(), start: z.string().optional(), end: z.string().optional(), duties: z.array(z.string()).default([]), achievements: z.array(z.string()).default([]) })).default([]),
  education: z.array(z.object({ institution: z.string().default(""), degree: z.string().optional(), field: z.string().optional(), start: z.string().optional(), end: z.string().optional() })).default([]),
  courses: z.array(z.object({ name: z.string(), issuer: z.string().optional(), date: z.string().optional() })).default([]),
  certificates: z.array(z.object({ name: z.string(), issuer: z.string().optional(), date: z.string().optional() })).default([]),
  skills: z.array(z.string()).default([]),
  languages: z.array(z.object({ name: z.string(), level: z.string().optional() })).default([]),
  projects: z.array(z.object({ name: z.string(), role: z.string().optional(), description: z.string().default(""), url: z.string().optional() })).default([]),
  confidence: z.number().min(0).max(1).default(0.5),
});
export type ParsedResume = z.infer<typeof Parsed>;

export async function parseResume(input: { text: string }, pref: Preference) {
  const r = await callAI({ system: P.parseResumePrompt(), user: input.text, schema: Parsed, temperature: 0 }, { preference: pref });
  return { parsed: r.data, provider: r.provider, fallback: r.fallback };
}
