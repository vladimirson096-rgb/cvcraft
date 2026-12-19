import { describe, expect, it } from "vitest";
import { renderSite, defaultSite, safeUrl, siteDocument } from "@/lib/site/render";
import { demoResume } from "@/lib/demo/resume";

const fontCss = `@font-face { font-family: Unbounded; src: url("/fonts/unbounded/u.woff2") format("woff2"); }
@font-face { font-family: "IBM Plex Mono"; src: url("/fonts/ibm-plex-mono/m.woff2") format("woff2"); }
@font-face { font-family: Manrope; src: url("/fonts/manrope/m.woff2") format("woff2"); }`;

describe("site generator", () => {
  const site = defaultSite(demoResume, "s1");
  it("keeps only the fonts in use, quoted or not, and rewrites their URLs", () => {
    const parts = renderSite(demoResume, site, {}, { fontCss, fontBase: "fonts/" });
    expect(parts.fonts.sort()).toEqual(["manrope/m.woff2", "unbounded/u.woff2"]);
    expect(parts.css).toContain("url(fonts/unbounded/u.woff2)");
    expect(parts.css).not.toContain("ibm-plex-mono");
  });
  it("renders resume content and hides hidden sections", () => {
    const hidden = { ...site, sections: site.sections.map((s) => (s.type === "skills" ? { ...s, hidden: true } : s)) };
    const { html } = renderSite(demoResume, hidden, { pdfHref: "resume.pdf" }, { fontCss, fontBase: "/fonts/" });
    expect(html).toContain("Дилноза Каримова");
    expect(html).toContain("Увеличила выручку");
    expect(html).toContain('href="resume.pdf"');
    expect(html).not.toContain('id="skills"');
  });
  it("escapes user text and neutralises unsafe links", () => {
    const evil = { ...demoResume, personal: { ...demoResume.personal, fullName: '<img src=x onerror="alert(1)">', links: [{ type: "site" as const, url: "javascript:alert(1)", label: "x" }] } };
    const { html } = renderSite(evil, site, {}, { fontCss, fontBase: "/fonts/" });
    expect(html).not.toContain("<img src=x");
    expect(html).toContain('href="#"');
    expect(safeUrl("t.me/user")).toBe("https://t.me/user");
  });
  it("no animation → no script", () => {
    const parts = renderSite(demoResume, { ...site, animations: "none" }, {}, { fontCss, fontBase: "/fonts/" });
    expect(siteDocument(demoResume, site, parts)).not.toContain("<script");
  });
});
