"use client";

import * as React from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  AlertCircle,
  ArrowLeft,
  Globe,
  Check,
  Download,
  FileDown,
  FileText,
  Loader2,
  PanelLeft,
  PanelRight,
  Printer,
  Redo2,
  Undo2,
} from "lucide-react";
import { db, renameProject } from "@/lib/db/local";
import { openResume, redo, startAutosave, undo, useEditor, useHistory, useSaveStatus } from "@/lib/store/editor-store";
import { useResumePages } from "@/components/resume/resume-document";
import { setAt } from "@/lib/path";
import { stepForPath } from "./steps-panel";
import { InlineRename } from "@/components/app/inline-rename";
import { Button, IconButton, buttonVariants } from "@/components/ui/button";
import { Skeleton, toast } from "@/components/ui/feedback";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger, Tooltip } from "@/components/ui/overlays";
import { SheetViewport } from "./sheet-viewport";
import { StepsPanel, type StepId } from "./steps-panel";
import { SidePanel, type SideTab } from "./side-panel";
import { VersionMenu } from "./versions";
import { AIBusy, AIReviewDialog } from "./ai/ai-review";
import { useVacancyDraft } from "./vacancy/vacancy-state";
import { useProjectVacancy } from "./vacancy/vacancy-panel";
import type { HighlightEntry, Highlights } from "@/components/resume/resume-document";
import { cn } from "@/lib/utils";

type MobileTab = "steps" | "sheet" | "side";

/** Loads the project, owns the editor layout. SPEC §4, TASKS 3.1–3.4. */
export function EditorShell({ projectId }: { projectId: string }) {
  const project = useLiveQuery(() => db.projects.get(projectId).then((p) => p ?? null), [projectId]);
  const resume = useEditor((s) => s.resume);
  const activeId = project?.activeResumeId;

  // Load the active resume version, then hand persistence to autosave (flushed on switch/unmount).
  React.useEffect(() => {
    if (!project || !activeId) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    db.resumes.get(activeId).then((r) => {
      if (cancelled || !r) return;
      openResume(r);
      stop = startAutosave(project.id);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the project or version changes
  }, [project?.id, activeId]);

  // keep the editor mounted while switching versions; show a skeleton only on first load
  if (project === undefined || (project && (!resume || resume.projectId !== projectId)))
    return (
      <div className="flex flex-1 flex-col gap-4 p-6" aria-busy>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="mx-auto aspect-[210/297] w-full max-w-lg" />
      </div>
    );

  if (project === null)
    return (
      <div className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-4 px-6 py-20 text-center">
        <h1 className="text-2xl font-semibold">Проект не найден на этом устройстве</h1>
        <p className="text-ink-muted">
          Резюме хранятся в браузере, где их создали. Возможно, проект удалён или открыт на другом устройстве.
        </p>
        <Link href="/dashboard" className={buttonVariants()}>
          К моим резюме
        </Link>
      </div>
    );

  return <Editor projectName={project.name} projectId={project.id} />;
}

function Editor({ projectId, projectName }: { projectId: string; projectName: string }) {
  const resume = useEditor((s) => s.resume)!;
  const [step, setStep] = React.useState<StepId>("personal");
  const [view, setView] = React.useState<"list" | "form">("list");
  const [focus, setFocus] = React.useState<{ path: string; n: number } | undefined>();
  const [sideTab, setSideTab] = React.useState<SideTab>("theme");
  const [leftOpen, setLeftOpen] = React.useState(true);
  const [rightOpen, setRightOpen] = React.useState(true);
  const [mobileTab, setMobileTab] = React.useState<MobileTab>("steps");

  useUndoShortcuts();
  useProjectVacancy(projectId);

  const update = useEditor((s) => s.update);
  const commit = React.useCallback((path: string, value: string) => update((d) => setAt(d, path, value)), [update]);
  const onFocusPath = React.useCallback((path: string) => {
    setStep(stepForPath(useEditor.getState().resume!, path));
    setView("form");
    setFocus((f) => ({ path, n: (f?.n ?? 0) + 1 }));
  }, []);
  const moveSection = React.useCallback(
    (from: number, dir: -1 | 1) =>
      update((d) => {
        const to = from + dir;
        if (to < 0 || to >= d.sections.length) return;
        const [x] = d.sections.splice(from, 1);
        d.sections.splice(to, 0, x);
      }),
    [update],
  );
  const openStep = React.useCallback((id: StepId) => {
    setStep(id);
    setView("form");
  }, []);
  const highlights = useVacancyHighlights();
  const { pages, printPages, pageCount, measureNode } = useResumePages(resume, {
    editable: true,
    commit,
    onFocusPath,
    moveSection,
    highlights,
  });

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col" data-testid="editor">
      <Toolbar
        projectId={projectId}
        projectName={projectName}
        leftOpen={leftOpen}
        rightOpen={rightOpen}
        onToggleLeft={() => setLeftOpen((v) => !v)}
        onToggleRight={() => setRightOpen((v) => !v)}
      />

      {/* Below lg: one zone at a time */}
      <div className="flex border-b border-line bg-paper lg:hidden" role="tablist" aria-label="Разделы редактора">
        {(
          [
            ["steps", "Данные"],
            ["sheet", "Лист"],
            ["side", "Настройки"],
          ] as [MobileTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={mobileTab === id}
            onClick={() => setMobileTab(id)}
            className={cn(
              "flex-1 border-b-2 py-2.5 text-sm font-medium transition-colors",
              mobileTab === id ? "border-pen text-pen" : "border-transparent text-ink-muted hover:text-ink",
            )}
            data-testid={`mobile-tab-${id}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        className="grid min-h-0 flex-1 grid-cols-1 lg:[grid-template-columns:var(--cols)]"
        style={
          { "--cols": `${leftOpen ? "minmax(300px,360px)" : "0px"} minmax(0,1fr) ${rightOpen ? "320px" : "0px"}` } as React.CSSProperties
        }
      >
        <aside
          aria-label="Шаги заполнения"
          className={cn(
            "min-h-0 flex-col overflow-hidden border-line bg-paper lg:col-start-1 lg:row-start-1 lg:border-r",
            mobileTab === "steps" ? "flex" : "hidden",
            leftOpen ? "lg:flex" : "lg:hidden",
          )}
          data-testid="zone-steps"
        >
          <StepsPanel resume={resume} active={step} view={view} focus={focus} onOpen={openStep} onBack={() => setView("list")} />
        </aside>

        <section
          aria-label="Предпросмотр листа"
          className={cn(
            "min-h-0 min-w-0 flex-col bg-desk lg:col-start-2 lg:row-start-1 lg:flex",
            mobileTab === "sheet" ? "flex" : "hidden",
          )}
          data-testid="zone-sheet"
        >
          <OverflowBanner pageCount={pageCount} />
          <SheetViewport pages={pages} />
        </section>

        <aside
          aria-label="Оформление, AI и вакансия"
          className={cn(
            "min-h-0 flex-col overflow-hidden border-line bg-paper lg:col-start-3 lg:row-start-1 lg:border-l",
            mobileTab === "side" ? "flex" : "hidden",
            rightOpen ? "lg:flex" : "lg:hidden",
          )}
          data-testid="zone-side"
        >
          <SidePanel resume={resume} tab={sideTab} onTab={setSideTab} />
        </aside>
      </div>

      {/* measuring layer lives outside the tab zones: a hidden zone would measure as zero */}
      {measureNode}
      <PrintArea pages={printPages} />
      <AIReviewDialog />
      <AIBusy />
    </div>
  );
}

/* ------------------------------ Vacancy highlights ----------------------------- */

/** Evidence quotes from the vacancy analysis → marker on the sheet (TASKS 10.4). Never printed. */
function useVacancyHighlights(): Highlights | undefined {
  const analysis = useVacancyDraft((s) => s.analysis);
  const on = useVacancyDraft((s) => s.highlight);
  const active = useVacancyDraft((s) => s.activeReq);
  const map = React.useMemo(() => {
    const m = new Map<string, HighlightEntry>();
    for (const r of analysis?.requirements ?? []) {
      if (r.status === "missing") continue;
      for (const e of r.evidence ?? []) {
        const cur = m.get(e.path) ?? { kind: r.status === "matched" ? "match" : "partial", quotes: [], reqs: [] };
        if (r.status === "matched") cur.kind = "match";
        cur.quotes.push(e.quote);
        cur.reqs.push(r.id);
        m.set(e.path, cur);
      }
    }
    return m;
  }, [analysis]);
  return React.useMemo(() => (on && map.size ? { map, active } : undefined), [on, map, active]);
}

/* ------------------------------ Overflow banner ----------------------------- */

/** TASKS 5.4: tell how many pages the resume takes and offer one-click tightening. */
function OverflowBanner({ pageCount }: { pageCount: number }) {
  const update = useEditor((s) => s.update);
  const theme = useEditor((s) => s.resume!.theme);
  if (pageCount < 2) return null;
  const canMargins = theme.pageMargin > 10 || theme.sectionGap > 2;
  const canSize = theme.baseSize > 9;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2 text-sm",
        pageCount > 2 ? "border-warning/30 bg-warning-soft text-warning" : "border-line bg-paper text-ink-soft",
      )}
      role="status"
      data-testid="overflow-banner"
    >
      <span className="font-medium">
        Резюме занимает {pageCount} {pageCount < 5 ? "страницы" : "страниц"}
        {pageCount > 2 ? " — рекрутеры обычно читают первые две" : ""}
      </span>
      <span className="ml-auto flex gap-1">
        <Button
          size="sm"
          variant="ghost"
          disabled={!canMargins}
          onClick={() =>
            update((d) => {
              d.theme.pageMargin = Math.max(10, d.theme.pageMargin - 2);
              d.theme.sectionGap = Math.max(2, d.theme.sectionGap - 1);
            })
          }
        >
          Уменьшить отступы
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={!canSize}
          onClick={() => update((d) => void (d.theme.baseSize = Math.max(9, d.theme.baseSize - 0.5)))}
        >
          Уменьшить текст на 0,5 pt
        </Button>
      </span>
    </div>
  );
}

/* --------------------------------- Toolbar --------------------------------- */

function Toolbar(props: {
  projectId: string;
  projectName: string;
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
}) {
  const [renaming, setRenaming] = React.useState(false);
  const canUndo = useHistory((s) => s.pastStates.length > 0);
  const canRedo = useHistory((s) => s.futureStates.length > 0);

  return (
    <div
      className="flex h-12 shrink-0 items-center gap-1 border-b border-line bg-paper px-2 sm:px-3"
      role="toolbar"
      aria-label="Панель редактора"
    >
      <Tooltip content="Мои резюме">
        <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "icon-sm" })} aria-label="Мои резюме">
          <ArrowLeft />
        </Link>
      </Tooltip>
      <IconButton
        label={props.leftOpen ? "Скрыть шаги" : "Показать шаги"}
        size="icon-sm"
        className="hidden lg:inline-flex"
        aria-pressed={props.leftOpen}
        onClick={props.onToggleLeft}
        data-testid="toggle-left"
      >
        <PanelLeft />
      </IconButton>

      <div className="mx-1 min-w-0 flex-1 lg:flex-none">
        {renaming ? (
          <InlineRename
            initial={props.projectName}
            className="h-8 w-[min(60vw,320px)] px-2 text-sm font-semibold"
            onDone={async (name) => {
              setRenaming(false);
              if (name && name !== props.projectName) await renameProject(props.projectId, name);
            }}
          />
        ) : (
          <button
            onClick={() => setRenaming(true)}
            className="max-w-full truncate rounded-control px-2 py-1 text-left text-sm font-semibold hover:bg-desk"
            title="Переименовать"
            data-testid="editor-title"
          >
            {props.projectName}
          </button>
        )}
      </div>

      <VersionMenu projectId={props.projectId} />
      <SaveIndicator />

      <div className="ml-auto flex shrink-0 items-center gap-1">
        <IconButton label="Отменить (Ctrl+Z)" size="icon-sm" onClick={undo} disabled={!canUndo} data-testid="undo">
          <Undo2 />
        </IconButton>
        <IconButton label="Повторить (Ctrl+Shift+Z)" size="icon-sm" onClick={redo} disabled={!canRedo} data-testid="redo">
          <Redo2 />
        </IconButton>
        <Link
          href={`/editor/${props.projectId}/site`}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
          aria-label="Сайт-портфолио"
          data-testid="open-site"
        >
          <Globe />
          <span className="hidden md:inline">Сайт</span>
        </Link>
        <ExportMenu />
        <IconButton
          label={props.rightOpen ? "Скрыть панель оформления" : "Показать панель оформления"}
          size="icon-sm"
          className="hidden lg:inline-flex"
          aria-pressed={props.rightOpen}
          onClick={props.onToggleRight}
          data-testid="toggle-right"
        >
          <PanelRight />
        </IconButton>
      </div>
    </div>
  );
}

function SaveIndicator() {
  const { status } = useSaveStatus();
  const content = {
    idle: { icon: <Check />, text: "Сохранено", cls: "text-ink-muted" },
    saved: { icon: <Check />, text: "Сохранено", cls: "text-ink-muted" },
    saving: { icon: <Loader2 className="animate-spin" />, text: "Сохраняется…", cls: "text-ink-muted" },
    error: { icon: <AlertCircle />, text: "Не сохранено: нет доступа к хранилищу браузера", cls: "text-danger" },
  }[status];
  return (
    <span
      className={cn("hidden items-center gap-1.5 px-2 text-xs lg:inline-flex [&_svg]:size-3.5", content.cls)}
      role="status"
      aria-live="polite"
      data-testid="save-status"
      data-status={status}
    >
      {content.icon}
      {content.text}
    </span>
  );
}

function ExportMenu() {
  const [busy, setBusy] = React.useState<null | "pdf" | "docx">(null);
  const run = async (kind: "pdf" | "docx") => {
    setBusy(kind);
    try {
      const { exportDocx, exportPdf } = await import("@/lib/export/client");
      const r = useEditor.getState().resume!;
      await (kind === "pdf" ? exportPdf(r) : exportDocx(r));
      toast({ title: kind === "pdf" ? "PDF скачан" : "DOCX скачан" });
    } catch (e) {
      toast({ title: kind === "pdf" ? "PDF не собран" : "DOCX не собран", description: (e as Error).message, tone: "danger" });
    } finally {
      setBusy(null);
    }
  };
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button size="sm" className="ml-1" aria-label="Экспорт" data-testid="export-menu" disabled={!!busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Download />}
          <span className="hidden sm:inline">Экспорт</span>
        </Button>
      </MenuTrigger>
      <MenuContent className="w-64">
        <MenuLabel>Скачать резюме</MenuLabel>
        <MenuItem onSelect={() => run("pdf")} data-testid="export-pdf">
          <FileDown />
          <span className="flex flex-col">
            <span>PDF</span>
            <span className="text-xs text-ink-muted">Векторный, текст выделяется</span>
          </span>
        </MenuItem>
        <MenuItem onSelect={() => run("docx")} data-testid="export-docx">
          <FileText />
          <span className="flex flex-col">
            <span>DOCX</span>
            <span className="text-xs text-ink-muted">Редактируемый в Word</span>
          </span>
        </MenuItem>
        <MenuSeparator />
        <MenuItem onSelect={() => setTimeout(() => window.print(), 50)} data-testid="print">
          <Printer /> Печать
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

/* ------------------------------ Shortcuts, print ---------------------------- */

function isTextTarget(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

/** Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y — outside text fields (they keep native undo). */
function useUndoShortcuts() {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || isTextTarget(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((k === "z" && e.shiftKey) || k === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

const subscribeNoop = () => () => {};

/** Pages at true A4 size, shown only when printing (see .print-root in globals.css). */
export function PrintArea({ pages }: { pages: React.ReactNode[] }) {
  const mounted = React.useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  if (!mounted) return null;
  return createPortal(
    <div className="print-root" aria-hidden>
      {pages.map((p, i) => (
        <div key={i} className="print-page">
          {p}
        </div>
      ))}
    </div>,
    document.body,
  );
}
