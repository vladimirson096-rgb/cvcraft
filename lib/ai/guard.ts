// Guard against invented facts (SPEC §5.4). Pure functions — unit-tested.
//
// An AI rewrite may rephrase, reorder and shorten, but every number, percentage, year,
// Latin-script name (tools, companies: amoCRM, Bitrix24, SAP) and capitalised proper name
// in its output must already exist somewhere in the user's own data.

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[ \s]+/g, " ");

/** Facts we can check mechanically in a piece of text. */
export function extractEntities(text: string, opts: { cyrillicNames?: boolean } = {}): string[] {
  const found = new Set<string>();
  // numbers incl. decimals and percents: 34%, 1.5, 400, 2024
  for (const m of text.matchAll(/\d+(?:[.,]\d+)?\s?%?/g)) found.add(m[0].replace(/\s/g, "").replace(",", "."));
  // latin words/tokens with a capital letter or digit: amoCRM, Bitrix24, SAP, Excel
  for (const m of text.matchAll(/\b[A-Za-z][A-Za-z0-9+#.\-]*[A-Za-z0-9+#]\b/g)) {
    const w = m[0];
    if (/[A-Z0-9]/.test(w) && w.length > 1) found.add(w);
  }
  // capitalised Cyrillic words not at sentence start (company names) — off for translations
  if (opts.cyrillicNames !== false)
    for (const sentence of text.split(/[.!?\n]+/)) {
      const words = sentence.trim().split(/[\s,;:()«»"—–]+/).filter(Boolean);
      words.slice(1).forEach((w) => /^[А-ЯЁ][а-яё]{2,}/.test(w) && found.add(w.replace(/[^А-Яа-яЁё-]/g, "")));
    }
  return [...found];
}

/** Entities in `after` that appear nowhere in the source corpus. */
export function newEntities(after: string, source: string, opts?: { cyrillicNames?: boolean }): string[] {
  const src = norm(source);
  const srcNumbers = new Set([...src.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => m[0].replace(",", ".")));
  return extractEntities(after, opts).filter((e) => {
    const n = norm(e);
    if (/^\d/.test(n)) {
      const num = n.replace("%", "");
      return !srcNumbers.has(num);
    }
    // stem-ish match for Cyrillic inflections: compare first 5 letters
    if (/[а-я]/.test(n)) return !src.includes(n.slice(0, Math.max(4, Math.min(n.length, 5))));
    return !src.includes(n);
  });
}

export type FieldChange = { path: string; before: string; after: string; reason: string; flagged?: "new-entity"; newEntities?: string[]; styleNotes?: string[] };

/** Mark changes that introduce facts not present in the source. */
export function guardChanges(changes: Omit<FieldChange, "flagged" | "newEntities">[], source: string, opts?: { cyrillicNames?: boolean }): FieldChange[] {
  return changes.map((c) => {
    const fresh = newEntities(c.after, source, opts);
    return fresh.length ? { ...c, flagged: "new-entity", newEntities: fresh } : c;
  });
}
