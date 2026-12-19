"use client";

import { Sparkles } from "lucide-react";
import type { Resume } from "@/lib/schema/resume";
import { useEditor } from "@/lib/store/editor-store";
import { FONTS, type FontId } from "@/lib/fonts";
import { Select, Slider, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/controls";
import { Field } from "@/components/ui/field";
import { AIPanel } from "./ai/ai-menus";
import { VacancyPanel } from "./vacancy/vacancy-panel";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/overlays";
import { ResumeThumb, withTemplate } from "@/components/resume/resume-document";
import { BACKGROUNDS, PALETTES, TEMPLATES, TEMPLATE_LIST } from "@/lib/templates";
import { Check, LayoutTemplate } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

const comma = (digits: number) => (v: number) => v.toFixed(digits).replace(".", ",");

export type SideTab = "theme" | "ai" | "vacancy";

/** Right panel: theme of the sheet, AI assistant, vacancy analysis. */
export function SidePanel({ resume, tab, onTab }: { resume: Resume; tab: SideTab; onTab: (t: SideTab) => void }) {
  const update = useEditor((s) => s.update);
  const t = resume.theme;
  const setTheme = <K extends keyof Resume["theme"]>(key: K, value: Resume["theme"][K]) =>
    update(
      (d) => {
        d.theme[key] = value;
      },
      { group: `theme.${key}` },
    );

  const fontOptions = (Object.entries(FONTS) as [FontId, (typeof FONTS)[FontId]][])
    .filter(([, f]) => f.kind !== "mono")
    .map(([id, f]) => ({ value: id, label: f.label, style: { fontFamily: f.stack } }));

  return (
    <Tabs value={tab} onValueChange={(v) => onTab(v as SideTab)} className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-line p-3">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="theme" className="justify-center">
            Оформление
          </TabsTrigger>
          <TabsTrigger value="ai" className="justify-center">
            <Sparkles /> AI
          </TabsTrigger>
          <TabsTrigger value="vacancy" className="justify-center">
            Вакансия
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="theme" className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
        <TemplatePicker resume={resume} />
        <ColorControls resume={resume} />
        <Field label="Шрифт заголовков">
          <Select value={t.fontHeading} onValueChange={(v) => setTheme("fontHeading", v)} options={fontOptions} />
        </Field>
        <Field label="Шрифт текста">
          <Select value={t.fontBody} onValueChange={(v) => setTheme("fontBody", v)} options={fontOptions} />
        </Field>
        <Slider
          label="Размер текста"
          unit="pt"
          min={9}
          max={12}
          step={0.5}
          value={[t.baseSize]}
          onValueChange={([v]) => setTheme("baseSize", v)}
          format={comma(1)}
          data-testid="theme-size"
        />
        <Slider
          label="Межстрочный интервал"
          min={1.2}
          max={1.7}
          step={0.05}
          value={[t.lineHeight]}
          onValueChange={([v]) => setTheme("lineHeight", v)}
          format={comma(2)}
        />
        <Slider
          label="Поля страницы"
          unit="мм"
          min={10}
          max={25}
          step={1}
          value={[t.pageMargin]}
          onValueChange={([v]) => setTheme("pageMargin", v)}
        />
        <Slider
          label="Расстояние между разделами"
          unit="мм"
          min={2}
          max={10}
          step={0.5}
          value={[t.sectionGap]}
          onValueChange={([v]) => setTheme("sectionGap", v)}
          format={comma(1)}
        />
      </TabsContent>

      <TabsContent value="ai" className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        <AIPanel />
      </TabsContent>

      <TabsContent value="vacancy" className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        <VacancyPanel />
      </TabsContent>
    </Tabs>
  );
}

/* ------------------------------ template gallery (TASKS 4.7) ------------------------------ */

function TemplatePicker({ resume }: { resume: Resume }) {
  const update = useEditor((s) => s.update);
  const [open, setOpen] = React.useState(false);
  const current = TEMPLATES[resume.templateId];
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-ink-soft">Шаблон</span>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button
            className="flex items-center gap-3 rounded-control border border-line-strong bg-paper p-2 text-left hover:border-ink-faint"
            data-testid="open-templates"
          >
            <div className="w-12 shrink-0">
              <ResumeThumb resume={resume} />
            </div>
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">{current.name}</span>
              <span className="text-xs text-ink-muted">Сменить шаблон</span>
            </span>
            <LayoutTemplate className="ml-auto size-4 text-ink-muted" />
          </button>
        </DialogTrigger>
        <DialogContent
          title="Шаблоны"
          description="Показаны на ваших данных. Шрифты и цвета подстроятся под шаблон — их можно поменять потом."
          wide
        >
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3" data-testid="template-gallery">
            {TEMPLATE_LIST.map((t) => {
              const active = t.id === resume.templateId;
              return (
                <li key={t.id}>
                  <button
                    className={cn(
                      "flex w-full flex-col gap-2 rounded-panel p-2 text-left transition-colors",
                      active ? "bg-pen-soft" : "hover:bg-desk",
                    )}
                    aria-pressed={active}
                    onClick={() => {
                      if (!active)
                        update((d) => {
                          const next = withTemplate(d as Resume, t.id);
                          d.templateId = next.templateId;
                          d.theme = next.theme;
                        });
                      setOpen(false);
                    }}
                    data-testid={`template-${t.id}`}
                  >
                    <ResumeThumb resume={resume} templateId={t.id} />
                    <span className="flex items-center gap-1.5 font-medium">
                      {active && <Check className="size-4 text-pen" />}
                      {t.name}
                    </span>
                    <span className="text-xs text-ink-muted">{t.note}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ------------------------------ colours (TASKS 5.1) ------------------------------ */

function ColorControls({ resume }: { resume: Resume }) {
  const update = useEditor((s) => s.update);
  const p = resume.theme.palette;
  const setPalette = (patch: Partial<Resume["theme"]["palette"]>, group?: string) =>
    update((d) => void Object.assign(d.theme.palette, patch), group ? { group } : undefined);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink-soft">Палитра</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Палитра">
          {PALETTES.map((pal) => {
            const active = pal.primary === p.primary && pal.accent === p.accent;
            return (
              <button
                key={pal.name}
                role="radio"
                aria-checked={active}
                title={pal.name}
                aria-label={pal.name}
                onClick={() => setPalette({ primary: pal.primary, accent: pal.accent })}
                className={cn(
                  "flex size-9 overflow-hidden rounded-full border-2",
                  active ? "border-pen" : "border-transparent hover:border-line-strong",
                )}
                data-testid="palette"
              >
                <span className="h-full w-1/2" style={{ background: pal.primary }} />
                <span className="h-full w-1/2" style={{ background: pal.accent }} />
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["primary", "Основной"],
              ["accent", "Акцент"],
              ["text", "Текст"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex min-w-0 flex-col items-center gap-1 rounded-control border border-line px-1 py-1.5 text-xs text-ink-soft"
            >
              <input
                type="color"
                value={p[key]}
                onChange={(e) => setPalette({ [key]: e.target.value }, `palette.${key}`)}
                className="size-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                aria-label={`Цвет: ${label}`}
              />
              {label}
            </label>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink-soft">Фон листа</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Фон листа">
          {BACKGROUNDS.map((bg) => (
            <button
              key={bg.value}
              role="radio"
              aria-checked={p.background === bg.value}
              title={bg.name}
              aria-label={bg.name}
              onClick={() => setPalette({ background: bg.value })}
              className={cn("size-8 rounded-control border-2", p.background === bg.value ? "border-pen" : "border-line")}
              style={{ background: bg.value }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
