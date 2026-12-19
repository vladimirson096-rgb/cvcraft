import type { Resume } from "@/lib/schema/resume";

// The resume as a flat list of editable text fields. The model sees and returns paths,
// never the raw structure, so it cannot add jobs, dates or sections.

export type TextField = { path: string; text: string };

const SKIP = new Set(["id", "type", "hidden", "level", "group", "start", "end", "date", "url", "assetId", "crop"]);

export function flattenText(resume: Pick<Resume, "personal" | "summary" | "sections">): TextField[] {
  const out: TextField[] = [];
  const walk = (v: unknown, path: string) => {
    if (typeof v === "string") {
      if (v.trim()) out.push({ path, text: v });
      return;
    }
    if (Array.isArray(v)) return v.forEach((x, i) => walk(x, `${path}.${i}`));
    if (v && typeof v === "object")
      for (const [k, x] of Object.entries(v)) {
        if (SKIP.has(k)) continue;
        walk(x, path ? `${path}.${k}` : k);
      }
  };
  walk({ personal: { fullName: resume.personal.fullName, title: resume.personal.title }, summary: resume.summary, sections: resume.sections }, "");
  // personal contacts are never rewritten by AI
  return out.filter((f) => !/^personal\.(email|phone|city|links)/.test(f.path));
}

/** All text of the resume in one string — the "source of truth" for the guard. */
export function corpus(resume: Pick<Resume, "personal" | "summary" | "sections">) {
  const parts = flattenText(resume).map((f) => f.text);
  // include dates and skill names that flattenText skips
  JSON.stringify(resume.sections, (k, v) => {
    if ((k === "start" || k === "end" || k === "date") && typeof v === "string") parts.push(v.slice(0, 4));
    return v;
  });
  return parts.join("\n");
}
