// Self-hosted font families (files in /public/fonts, @font-face in app/fonts.css).
// Shared by the theme panel, resume templates, the PDF print page and the site export.
export type FontId = "golos" | "manrope" | "unbounded" | "inter" | "pt-serif" | "plex-sans" | "plex-mono";

export const FONTS: Record<FontId, { label: string; family: string; stack: string; kind: "sans" | "serif" | "mono" | "display" }> = {
  golos: { label: "Golos Text", family: "Golos Text", stack: '"Golos Text", Arial, sans-serif', kind: "sans" },
  manrope: { label: "Manrope", family: "Manrope", stack: "Manrope, Arial, sans-serif", kind: "sans" },
  inter: { label: "Inter", family: "Inter", stack: "Inter, Arial, sans-serif", kind: "sans" },
  "plex-sans": { label: "IBM Plex Sans", family: "IBM Plex Sans", stack: '"IBM Plex Sans", Arial, sans-serif', kind: "sans" },
  "pt-serif": { label: "PT Serif", family: "PT Serif", stack: '"PT Serif", Georgia, serif', kind: "serif" },
  unbounded: { label: "Unbounded", family: "Unbounded", stack: "Unbounded, Arial, sans-serif", kind: "display" },
  "plex-mono": { label: "IBM Plex Mono", family: "IBM Plex Mono", stack: '"IBM Plex Mono", "Courier New", monospace', kind: "mono" },
};

/** Fallback used in DOCX export, where custom fonts may be missing on the reader's machine. */
export const DOCX_FALLBACK: Record<FontId, string> = {
  golos: "Arial",
  manrope: "Arial",
  inter: "Arial",
  "plex-sans": "Arial",
  "pt-serif": "Georgia",
  unbounded: "Arial",
  "plex-mono": "Courier New",
};
