// Pure pagination of one column of measured blocks into A4 pages (SPEC §4.3).
// No DOM here — measuring happens in components/resume/resume-document.tsx.

export type MeasuredBlock = {
  id: string;
  /** Height including the gap to the next block, px. */
  h: number;
  /** Blocks of one entry (e.g. a job) share a group; small groups move to the next page whole. */
  group?: string;
  /** Section titles, entry heads: never the last block on a page. */
  keepWithNext?: boolean;
};

export type Capacity = { first: number; rest: number };

/** Groups of up to this share of a page are kept together. */
const ATOMIC_SHARE = 0.5;
const EPS = 1;

export function paginate(blocks: MeasuredBlock[], cap: Capacity): string[][] {
  const pages: string[][] = [[]];
  let used = 0;
  const capOf = (i: number) => (i === 0 ? cap.first : cap.rest);
  const room = () => capOf(pages.length - 1) - used;
  const current = () => pages[pages.length - 1];
  const newPage = () => {
    pages.push([]);
    used = 0;
  };
  const put = (b: MeasuredBlock) => {
    current().push(b.id);
    used += b.h;
  };

  // split into consecutive groups
  const groups: MeasuredBlock[][] = [];
  for (const b of blocks) {
    const last = groups[groups.length - 1];
    if (last && b.group !== undefined && last[0].group === b.group) last.push(b);
    else groups.push([b]);
  }

  groups.forEach((group, gi) => {
    const total = group.reduce((s, b) => s + b.h, 0);
    const nextFirst = groups[gi + 1]?.[0];
    // a trailing keep-with-next block needs room for what follows it
    const tailNeed = group[group.length - 1].keepWithNext && nextFirst ? Math.min(nextFirst.h, cap.rest) : 0;

    if (total + tailNeed <= room() + EPS) {
      group.forEach(put);
      return;
    }
    if (current().length > 0 && total <= cap.rest * ATOMIC_SHARE) {
      newPage();
      group.forEach(put);
      return;
    }
    // place block by block
    group.forEach((b, i) => {
      const after = group[i + 1] ?? (i === group.length - 1 ? nextFirst : undefined);
      const need = b.h + (b.keepWithNext && after ? Math.min(after.h, cap.rest) : 0);
      if (need > room() + EPS && current().length > 0) newPage();
      put(b);
    });
  });

  return pages;
}

/** Pages needed for two independent columns (main + optional side). */
export function pageCount(...columns: string[][][]) {
  return Math.max(1, ...columns.map((c) => c.filter((p, i) => i === 0 || p.length > 0).length));
}
