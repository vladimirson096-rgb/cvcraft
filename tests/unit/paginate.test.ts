import { describe, expect, it } from "vitest";
import { paginate, pageCount, type MeasuredBlock } from "@/lib/layout/paginate";

const b = (id: string, h: number, extra: Partial<MeasuredBlock> = {}): MeasuredBlock => ({ id, h, ...extra });
const cap = { first: 800, rest: 1000 };

describe("paginate", () => {
  it("keeps everything on one page when it fits", () => {
    expect(paginate([b("a", 300), b("b", 400)], cap)).toEqual([["a", "b"]]);
  });

  it("moves overflow to the next page", () => {
    expect(paginate([b("a", 500), b("b", 400)], cap)).toEqual([["a"], ["b"]]);
  });

  it("uses a different capacity for the first page (header)", () => {
    expect(paginate([b("a", 500), b("b", 350)], { first: 800, rest: 900 })).toEqual([["a"], ["b"]]);
    expect(paginate([b("a", 500), b("b", 350)], { first: 900, rest: 900 })).toEqual([["a", "b"]]);
  });

  it("does not leave a section title last on a page", () => {
    const pages = paginate([b("x", 740), b("title", 40, { keepWithNext: true }), b("item", 100)], cap);
    expect(pages).toEqual([["x"], ["title", "item"]]);
  });

  it("moves a small group (job entry) to the next page whole", () => {
    const blocks = [b("x", 600), b("head", 40, { group: "job", keepWithNext: true }), b("p1", 60, { group: "job" }), b("p2", 200, { group: "job" })];
    expect(paginate(blocks, cap)).toEqual([["x"], ["head", "p1", "p2"]]);
  });

  it("splits a long group by bullets but keeps its head with the first bullet", () => {
    const bullets = Array.from({ length: 8 }, (_, i) => b(`p${i}`, 100, { group: "job" }));
    const blocks = [b("x", 500), b("head", 40, { group: "job", keepWithNext: true }), ...bullets];
    const pages = paginate(blocks, cap);
    expect(pages[0]).toEqual(["x", "head", "p0", "p1"]);
    expect(pages[1]).toEqual(["p2", "p3", "p4", "p5", "p6", "p7"]);
  });

  it("places a block taller than a page on its own page instead of looping", () => {
    expect(paginate([b("a", 100), b("huge", 2000), b("c", 100)], cap)).toEqual([["a"], ["huge"], ["c"]]);
  });

  it("counts pages across columns", () => {
    expect(pageCount([["a"], ["b"]], [["s"]])).toBe(2);
    expect(pageCount([[]])).toBe(1);
  });
});
