import { describe, expect, it } from "vitest";
import { formatPeriod, formatRelative, pluralRu } from "@/lib/format";

describe("format", () => {
  it("never says a fresh change happened in the future", () => {
    const now = 1_000_000_000_000;
    expect(formatRelative(now + 50_000, now)).toBe("только что");
    expect(formatRelative(now - 5 * 60_000, now)).toBe("5 минут назад");
  });
  it("formats periods", () => {
    expect(formatPeriod("2022-03", "present")).toBe("мар 2022 — н. в.");
  });
  it("plurals", () => {
    expect([1, 2, 5, 11, 21, 22].map((n) => pluralRu(n, ["запись", "записи", "записей"]))).toEqual(["запись", "записи", "записей", "записей", "запись", "записи"]);
  });
});
