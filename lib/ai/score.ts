import type { Requirement } from "@/lib/schema/vacancy";
import { getAt } from "@/lib/path";

// Deterministic vacancy match (SPEC §5.5): the model finds requirements and evidence,
// the server checks the evidence and computes the percentage.

const W = { must: 2, nice: 1 } as const;
const S = { matched: 1, partial: 0.5, missing: 0 } as const;

export function matchScore(reqs: Pick<Requirement, "kind" | "status">[]): number {
  if (!reqs.length) return 0;
  const total = reqs.reduce((s, r) => s + W[r.kind], 0);
  const got = reqs.reduce((s, r) => s + W[r.kind] * S[r.status], 0);
  return Math.round((100 * got) / total);
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[^\p{L}\p{N}%+#]+/gu, " ").trim();

/** Similarity of `quote` to the best window of `text` (token overlap, 0..1). */
export function quoteSimilarity(quote: string, text: string): number {
  const q = norm(quote).split(" ").filter(Boolean);
  if (!q.length) return 0;
  const t = new Set(norm(text).split(" ").filter(Boolean));
  if (norm(text).includes(norm(quote))) return 1;
  return q.filter((w) => t.has(w) || [...t].some((x) => x.length > 4 && w.length > 4 && x.slice(0, 5) === w.slice(0, 5))).length / q.length;
}

/**
 * Drop evidence that is not really in the resume and downgrade statuses accordingly:
 * a "matched" requirement with no surviving evidence becomes "missing".
 */
export function verifyEvidence(resume: unknown, reqs: Requirement[], threshold = 0.85): Requirement[] {
  return reqs.map((r) => {
    if (r.status === "missing") return { ...r, evidence: [] };
    const evidence = (r.evidence ?? []).filter((e) => {
      const text = getAt(resume, e.path);
      return typeof text === "string" && quoteSimilarity(e.quote, text) >= threshold;
    });
    return { ...r, evidence, status: evidence.length ? r.status : "missing" };
  });
}
