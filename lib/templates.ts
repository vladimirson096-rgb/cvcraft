import type { SectionType, TemplateId, Theme } from "@/lib/schema/resume";

// Composition of each resume template (SPEC §4.2). Visual styles live in components/resume/templates.css.

export type TemplateConfig = {
  id: TemplateId;
  name: string;
  note: string;
  /** Optional second column. Width in mm; the main column takes the rest. */
  side?: { widthMm: number; position: "left" | "right"; sections: SectionType[]; contacts?: boolean };
  /** Contacts line in the header (otherwise in the side column). */
  headerContacts: boolean;
  /** Title shown above the summary paragraph (undefined → no title). */
  summaryTitle?: string;
  skills: "inline" | "tags" | "list";
  /** Where entry dates go. */
  dates: "right" | "left" | "below";
  defaults: Pick<Theme, "fontHeading" | "fontBody"> & { palette: Theme["palette"] };
};

const ink = { text: "#18202b", muted: "#5b6573", background: "#ffffff" };

export const TEMPLATES: Record<TemplateId, TemplateConfig> = {
  classic: {
    id: "classic",
    name: "Классический",
    note: "Одна колонка, заголовки с засечками, контакты строкой под именем",
    headerContacts: true,
    skills: "inline",
    dates: "right",
    defaults: { fontHeading: "pt-serif", fontBody: "pt-serif", palette: { ...ink, primary: "#1f3a8a", accent: "#2343c8" } },
  },
  minimal: {
    id: "minimal",
    name: "Минималистичный",
    note: "Широкие поля, даты в отдельной колонке слева",
    headerContacts: true,
    summaryTitle: "О себе",
    skills: "inline",
    dates: "left",
    defaults: { fontHeading: "inter", fontBody: "inter", palette: { ...ink, primary: "#18202b", accent: "#5b6573" } },
  },
  corporate: {
    id: "corporate",
    name: "Корпоративный",
    note: "Шапка-полоса с фото, контакты и навыки справа",
    side: { widthMm: 58, position: "right", sections: ["skills", "languages", "certificates", "courses", "references"], contacts: true },
    headerContacts: false,
    summaryTitle: "Профиль",
    skills: "list",
    dates: "right",
    defaults: { fontHeading: "plex-sans", fontBody: "plex-sans", palette: { ...ink, primary: "#1f3a8a", accent: "#2f6fd6" } },
  },
  creative: {
    id: "creative",
    name: "Креативный",
    note: "Цветная боковая колонка и крупное имя",
    side: { widthMm: 64, position: "left", sections: ["skills", "languages", "courses", "certificates"], contacts: true },
    headerContacts: false,
    summaryTitle: "Обо мне",
    skills: "list",
    dates: "below",
    defaults: { fontHeading: "unbounded", fontBody: "manrope", palette: { ...ink, primary: "#2343c8", accent: "#e8553d" } },
  },
  tech: {
    id: "tech",
    name: "Технологичный",
    note: "Таймлайн опыта и навыки тегами",
    side: { widthMm: 56, position: "right", sections: ["skills", "languages", "certificates", "courses"] },
    headerContacts: true,
    skills: "tags",
    dates: "below",
    defaults: { fontHeading: "plex-mono", fontBody: "plex-sans", palette: { ...ink, primary: "#18202b", accent: "#0f7b6c" } },
  },
};

export const TEMPLATE_LIST = Object.values(TEMPLATES);

/** Colour presets for the theme panel. */
export const PALETTES: { name: string; primary: string; accent: string }[] = [
  { name: "Чернила", primary: "#1f3a8a", accent: "#2343c8" },
  { name: "Графит", primary: "#18202b", accent: "#5b6573" },
  { name: "Изумруд", primary: "#0f5446", accent: "#0f7b6c" },
  { name: "Бордо", primary: "#6b1d2a", accent: "#a33a3a" },
  { name: "Сумерки", primary: "#3b2a6b", accent: "#6a4fc7" },
  { name: "Терракота", primary: "#7a3b1d", accent: "#c4622d" },
];

export const BACKGROUNDS: { name: string; value: string }[] = [
  { name: "Белый", value: "#ffffff" },
  { name: "Слоновая кость", value: "#fbfaf6" },
  { name: "Холодный серый", value: "#f6f8fa" },
  { name: "Голубоватый", value: "#f4f7fd" },
];
