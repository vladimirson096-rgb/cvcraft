"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, FileText, FileUp, Loader2, Upload } from "lucide-react";
import type { Resume } from "@/lib/schema/resume";
import { pluralRu } from "@/lib/format";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/overlays";
import { toast } from "@/components/ui/feedback";

function useCreate(fromDemo: boolean) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const run = async () => {
    setBusy(true);
    try {
      // the local database is loaded on demand: keeps it out of the home page bundle
      const { createProject } = await import("@/lib/db/local");
      const id = await createProject({ fromDemo });
      router.push(`/editor/${id}`);
    } catch {
      setBusy(false);
      toast({
        title: "Не удалось создать резюме",
        description: "Браузер не дал доступ к локальному хранилищу. Выйдите из режима инкогнито или разрешите хранение данных для сайта.",
        tone: "danger",
      });
    }
  };
  return { busy, run };
}

export function CreateResumeButton({ children = "Новое резюме", icon = true, ...props }: ButtonProps & { icon?: boolean }) {
  const { busy, run } = useCreate(false);
  return (
    <Button onClick={run} disabled={busy} data-testid="create-resume" {...props}>
      {icon && <FilePlus2 />}
      {children}
    </Button>
  );
}

export function CreateFromDemoButton({ children = "Открыть пример", icon = true, ...props }: ButtonProps & { icon?: boolean }) {
  const { busy, run } = useCreate(true);
  return (
    <Button variant="secondary" onClick={run} disabled={busy} data-testid="create-demo" {...props}>
      {icon && <FileText />}
      {children}
    </Button>
  );
}

const ACCEPT = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Import a PDF/DOCX resume: text extraction → AI parsing → review → new project (TASKS 12.1–12.2). */
export function ImportResumeButton(props: ButtonProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [drag, setDrag] = React.useState(false);
  const [stage, setStage] = React.useState<null | "reading" | "parsing">(null);
  const [draft, setDraft] = React.useState<{ resume: import("@/lib/schema/resume").Resume; file: string } | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handle = async (file?: File) => {
    if (!file) return;
    const ok = /\.(pdf|docx)$/i.test(file.name);
    if (!ok) {
      toast({ title: "Этот формат не подходит", description: "Загрузите резюме в PDF или DOCX.", tone: "danger" });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: "Файл больше 10 МБ", description: "Сожмите PDF или сохраните резюме без крупных картинок.", tone: "danger" });
      return;
    }
    try {
      setStage("reading");
      const { extractText } = await import("@/lib/files");
      const { text, warning } = await extractText(file);
      if (warning === "scan" || text.length < 50) throw new Error("В файле почти нет текста — похоже на скан. Создайте резюме вручную.");
      setStage("parsing");
      const { postAI } = await import("@/lib/ai/client");
      const { parsed } = await postAI<{ parsed: import("@/lib/ai/tasks").ParsedResume }>("/api/ai/parse-resume", { text });
      const { parsedToResume } = await import("@/lib/import");
      const { nanoid } = await import("nanoid");
      setDraft({ resume: parsedToResume(parsed, nanoid()), file: file.name });
    } catch (e) {
      toast({ title: "Импорт не удался", description: (e as Error).message, tone: "danger" });
    } finally {
      setStage(null);
    }
  };

  const confirm = async () => {
    if (!draft) return;
    const { createProjectFromResume } = await import("@/lib/db/local");
    const id = await createProjectFromResume(draft.resume, draft.resume.personal.title || draft.file.replace(/\.\w+$/, ""));
    setOpen(false);
    setDraft(null);
    router.push(`/editor/${id}`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" data-testid="import-resume" {...props}>
          <FileUp /> Импорт из PDF или DOCX
        </Button>
      </DialogTrigger>
      <DialogContent
        title={draft ? "Проверьте данные" : "Импорт резюме"}
        description={
          draft
            ? "Так AI разложил ваше резюме по полям. Всё можно поправить в редакторе."
            : "Загрузите готовое резюме — данные разложатся по полям, и вы проверите их перед сохранением."
        }
      >
        {draft ? (
          <ImportReview resume={draft.resume} onConfirm={confirm} onCancel={() => setDraft(null)} />
        ) : stage ? (
          <p className="flex items-center gap-2 py-8 text-ink-soft" role="status" data-testid="import-stage">
            <Loader2 className="size-5 animate-spin text-pen" /> {stage === "reading" ? "Читаем файл…" : "Раскладываем по полям…"}
          </p>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              handle(e.dataTransfer.files[0]);
            }}
            className={`flex flex-col items-center gap-2 rounded-panel border-2 border-dashed px-6 py-10 text-center transition-colors ${
              drag ? "border-pen bg-pen-soft" : "border-line-strong hover:border-ink-faint"
            }`}
          >
            <Upload className="size-6 text-ink-muted" />
            <span className="font-medium">Перетащите файл сюда или выберите на устройстве</span>
            <span className="text-sm text-ink-muted">PDF или DOCX, до 10 МБ</span>
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => handle(e.target.files?.[0])}
          data-testid="import-input"
          aria-label="Файл резюме PDF или DOCX"
        />
      </DialogContent>
    </Dialog>
  );
}

/** Restore a project exported as JSON (TASKS 6.4). */
export function ImportJsonButton(props: ButtonProps) {
  const ref = React.useRef<HTMLInputElement>(null);
  const router = useRouter();
  return (
    <>
      <Button variant="ghost" onClick={() => ref.current?.click()} {...props}>
        <FileUp /> Загрузить проект
      </Button>
      <input
        ref={ref}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        tabIndex={-1}
        data-testid="import-json-input"
        aria-label="Файл проекта CVcraft (JSON)"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            const { importProjectJson } = await import("@/lib/db/local");
            const id = await importProjectJson(await file.text());
            toast({ title: "Проект загружен", action: { label: "Открыть", onClick: () => router.push(`/editor/${id}`) } });
          } catch {
            toast({
              title: "Это не файл проекта CVcraft",
              description: "Выберите файл .cvcraft.json, скачанный из редактора.",
              tone: "danger",
            });
          }
        }}
      />
    </>
  );
}

function ImportReview({ resume, onConfirm, onCancel }: { resume: Resume; onConfirm: () => void; onCancel: () => void }) {
  const p = resume.personal;
  const rows: [string, string][] = [
    ["Имя", p.fullName || "—"],
    ["Должность", p.title || "—"],
    ["Контакты", [p.city, p.email, p.phone].filter(Boolean).join(", ") || "—"],
    ...resume.sections.map(
      (s) => [s.title, `${s.items.length} ${pluralRu(s.items.length, ["запись", "записи", "записей"])}`] as [string, string],
    ),
  ];
  return (
    <div className="flex flex-col gap-4" data-testid="import-review">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        {rows.map(([k, v]) => (
          <React.Fragment key={k}>
            <dt className="text-ink-muted">{k}</dt>
            <dd>{v}</dd>
          </React.Fragment>
        ))}
      </dl>
      {resume.summary && <p className="line-clamp-3 rounded-control bg-desk p-3 text-sm text-ink-soft">{resume.summary}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Другой файл
        </Button>
        <Button onClick={onConfirm} data-testid="import-confirm">
          Создать резюме
        </Button>
      </div>
    </div>
  );
}
