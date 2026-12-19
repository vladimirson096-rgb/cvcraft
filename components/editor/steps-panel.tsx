"use client";

import * as React from "react";
import { nanoid } from "nanoid";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { SECTION_TITLES, type Resume, type Section, type SectionType } from "@/lib/schema/resume";
import { useEditor } from "@/lib/store/editor-store";
import { Button, IconButton } from "@/components/ui/button";
import { toast } from "@/components/ui/feedback";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/overlays";
import { pluralRu } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SortableList, SortableRow, move } from "./form/sortable";
import { StepForm } from "./form/step-form";
import { AIMenu } from "./ai/ai-menus";

export type StepId = "personal" | "summary" | `section:${string}`;
type Step = { id: StepId; title: string; filled: boolean; meta?: string; sectionId?: string; hidden?: boolean };

export function buildSteps(resume: Resume): Step[] {
  const p = resume.personal;
  return [
    {
      id: "personal",
      title: "Личные данные",
      filled: Boolean(p.fullName && (p.email || p.phone)),
      meta: p.fullName || "Фото, имя, контакты",
    },
    { id: "summary", title: "Должность и о себе", filled: Boolean(p.title && resume.summary), meta: p.title || "Кем хотите работать" },
    ...resume.sections.map((s) => ({
      id: `section:${s.id}` as StepId,
      title: s.title,
      filled: s.items.length > 0,
      meta: s.items.length ? `${s.items.length} ${pluralRu(s.items.length, ["запись", "записи", "записей"])}` : "Пусто",
      sectionId: s.id,
      hidden: s.hidden,
    })),
  ];
}

/** Which fill-in step owns a resume path (sheet click → form step). */
export function stepForPath(resume: Resume, path: string): StepId {
  if (path === "summary" || path === "personal.title") return "summary";
  if (path.startsWith("personal.")) return "personal";
  const m = path.match(/^sections\.(\d+)/);
  const section = m ? resume.sections[Number(m[1])] : undefined;
  return section ? `section:${section.id}` : "personal";
}

const ADDABLE: SectionType[] = ["experience", "education", "courses", "certificates", "skills", "languages", "projects", "references"];

/**
 * Left panel: the list of steps (reorder, hide, add, delete sections) or the form of one step.
 * TASKS 6.5–6.8, 7.1.
 */
export function StepsPanel({
  resume,
  active,
  view,
  focus,
  onOpen,
  onBack,
}: {
  resume: Resume;
  active: StepId;
  view: "list" | "form";
  focus?: { path: string; n: number };
  onOpen: (id: StepId) => void;
  onBack: () => void;
}) {
  const steps = buildSteps(resume);
  const idx = Math.max(
    0,
    steps.findIndex((s) => s.id === active),
  );
  if (view === "form") {
    const step = steps[idx];
    const next = steps[idx + 1];
    const prev = steps[idx - 1];
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-line px-2 py-2">
          <IconButton label="Все шаги" size="icon-sm" onClick={onBack} data-testid="steps-back">
            <ArrowLeft />
          </IconButton>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-xs text-ink-muted">
              Шаг {idx + 1} из {steps.length}
            </span>
            <h2 className="truncate text-sm font-semibold" data-testid="step-title">
              {step.title}
            </h2>
          </div>
          {step.id !== "personal" && (
            <AIMenu
              scopeTitle={step.title}
              paths={
                step.id === "summary"
                  ? ["summary", "personal.title"]
                  : [`sections.${resume.sections.findIndex((x) => x.id === step.sectionId)}`]
              }
            />
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4" data-testid="step-form">
          <StepForm step={step.id} focus={focus} />
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-line p-2">
          <Button variant="ghost" size="sm" disabled={!prev} onClick={() => prev && onOpen(prev.id)}>
            <ArrowLeft /> Назад
          </Button>
          {next ? (
            <Button size="sm" onClick={() => onOpen(next.id)} data-testid="step-next">
              {next.title.length > 18 ? "Далее" : `Далее: ${next.title}`} <ArrowRight />
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={onBack}>
              Готово
            </Button>
          )}
        </div>
      </div>
    );
  }
  return <StepList resume={resume} steps={steps} active={active} onOpen={onOpen} />;
}

function StepList({ resume, steps, active, onOpen }: { resume: Resume; steps: Step[]; active: StepId; onOpen: (id: StepId) => void }) {
  const update = useEditor((s) => s.update);
  const done = steps.filter((s) => s.filled).length;
  const fixed = steps.slice(0, 2);
  const sections = steps.slice(2);
  const present = new Set(resume.sections.map((s) => s.type));

  const addSection = (type: SectionType) => {
    const section = { id: nanoid(), type, title: SECTION_TITLES[type], hidden: false, items: [] } as Section;
    update((d) => void d.sections.push(section));
    onOpen(`section:${section.id}`);
  };
  const deleteSection = (sectionId: string) => {
    const i = resume.sections.findIndex((s) => s.id === sectionId);
    const removed = structuredClone(resume.sections[i]);
    update((d) => void d.sections.splice(i, 1));
    toast({
      title: `Раздел «${removed.title}» удалён`,
      action: { label: "Вернуть", onClick: () => update((d) => void d.sections.splice(i, 0, removed)) },
    });
  };

  const row = (step: Step, handle?: React.ReactNode) => (
    <div className="group relative flex items-center gap-1 pl-1">
      {handle ?? <span className="w-7 shrink-0" />}
      <button
        type="button"
        onClick={() => onOpen(step.id)}
        aria-current={step.id === active ? "step" : undefined}
        className={cn(
          "flex min-w-0 flex-1 items-start gap-3 rounded-control py-2 pr-16 pl-2 text-left transition-colors hover:bg-desk",
          step.id === active && "bg-pen-soft",
        )}
        data-testid="step"
      >
        <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", step.filled ? "bg-pen" : "border border-line-strong")} />
        <span className={cn("flex min-w-0 flex-col", step.hidden && "opacity-50")}>
          <span className="text-sm font-medium">{step.title}</span>
          <span className="truncate text-xs text-ink-muted">{step.hidden ? "Скрыт на листе" : step.meta}</span>
        </span>
      </button>
      {step.sectionId && (
        <span
          className={cn(
            "absolute top-1.5 right-1 flex",
            "[@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-within:opacity-100",
            step.hidden && "opacity-100",
          )}
        >
          <IconButton
            label={step.hidden ? `Показать «${step.title}» на листе` : `Скрыть «${step.title}» с листа`}
            size="icon-sm"
            onClick={() =>
              update((d) => {
                const s = d.sections.find((x) => x.id === step.sectionId);
                if (s) s.hidden = !s.hidden;
              })
            }
            data-testid="toggle-section"
          >
            {step.hidden ? <EyeOff /> : <Eye />}
          </IconButton>
          <IconButton
            label={`Удалить раздел «${step.title}»`}
            size="icon-sm"
            onClick={() => deleteSection(step.sectionId!)}
            data-testid="delete-section"
          >
            <Trash2 />
          </IconButton>
        </span>
      )}
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-2 border-b border-line px-4 py-4">
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-semibold">Заполнение</span>
          <span className="text-ink-muted tabular-nums" data-testid="fill-progress">
            {done} из {steps.length}
          </span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-desk-deep" aria-hidden>
          <div className="h-full rounded-full bg-pen transition-[width]" style={{ width: `${(done / steps.length) * 100}%` }} />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <ol className="flex flex-col gap-0.5" aria-label="Шаги заполнения">
          {fixed.map((s) => (
            <li key={s.id}>{row(s)}</li>
          ))}
        </ol>
        <SortableList ids={sections.map((s) => s.sectionId!)} onMove={(from, to) => update((d) => move(d.sections, from, to))}>
          <ol className="flex flex-col gap-0.5" aria-label="Разделы резюме" data-testid="section-list">
            {sections.map((s) => (
              <SortableRow key={s.sectionId} id={s.sectionId!} label={s.title}>
                {(handle) => row(s, handle)}
              </SortableRow>
            ))}
          </ol>
        </SortableList>
        <Menu>
          <MenuTrigger asChild>
            <Button variant="ghost" size="sm" className="mt-2 ml-9" data-testid="add-section">
              <Plus /> Добавить раздел
            </Button>
          </MenuTrigger>
          <MenuContent align="start">
            {ADDABLE.filter((t) => !present.has(t)).map((t) => (
              <MenuItem key={t} onSelect={() => addSection(t)}>
                {SECTION_TITLES[t]}
              </MenuItem>
            ))}
            <MenuItem onSelect={() => addSection("custom")}>Свой раздел</MenuItem>
          </MenuContent>
        </Menu>
      </div>
      <p className="border-t border-line p-4 text-xs text-ink-muted">
        Порядок разделов меняется перетаскиванием за ручку. Текст можно править прямо на листе.
      </p>
    </div>
  );
}
