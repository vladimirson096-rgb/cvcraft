"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronDown, Copy, FileJson, History, PenLine, RotateCcw, Save, Trash2 } from "lucide-react";
import { addSnapshot, createVersion, db, deleteVersion, exportProjectJson } from "@/lib/db/local";
import { useEditor } from "@/lib/store/editor-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { toast } from "@/components/ui/feedback";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/overlays";
import { formatRelative } from "@/lib/format";

const KIND = { auto: "Автоснимок", manual: "Сохранено вручную", "ai-apply": "Перед правкой AI" } as const;

/** Resume versions of the project (TASKS 7.5) + snapshot history (TASKS 6.4). */
export function VersionMenu({ projectId }: { projectId: string }) {
  const resume = useEditor((s) => s.resume)!;
  const versions = useLiveQuery(() => db.resumes.where("projectId").equals(projectId).sortBy("updatedAt"), [projectId]) ?? [];
  const [dialog, setDialog] = React.useState<null | "new" | "rename" | "history">(null);

  const switchTo = async (id: string) => {
    if (id !== resume.id) await db.projects.update(projectId, { activeResumeId: id });
  };
  const remove = async () => {
    try {
      await deleteVersion(projectId, resume.id);
      toast({ title: `Версия «${resume.name}» удалена` });
    } catch {
      toast({ title: "Это единственная версия", description: "Создайте ещё одну, прежде чем удалять эту.", tone: "danger" });
    }
  };
  const exportJson = async () => {
    const blob = await exportProjectJson(projectId);
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(await db.projects.get(projectId))?.name ?? "resume"}.cvcraft.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <Button variant="ghost" size="sm" className="max-w-28 gap-1 text-ink-muted lg:max-w-44" data-testid="version-menu">
            <span className="truncate">{resume.name}</span>
            <ChevronDown className="!size-3.5" />
          </Button>
        </MenuTrigger>
        <MenuContent align="start" className="w-72">
          <MenuLabel>Версии резюме</MenuLabel>
          <MenuRadioGroup value={resume.id} onValueChange={switchTo}>
            {versions.map((v) => (
              <MenuRadioItem key={v.id} value={v.id} description={formatRelative(v.updatedAt)}>
                {v.name}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
          <MenuSeparator />
          <MenuItem onSelect={() => setDialog("new")} data-testid="version-new">
            <Copy /> Новая версия из текущей
          </MenuItem>
          <MenuItem onSelect={() => setDialog("rename")}>
            <PenLine /> Переименовать версию
          </MenuItem>
          <MenuItem onSelect={() => setDialog("history")} data-testid="history-open">
            <History /> История изменений
          </MenuItem>
          <MenuItem onSelect={exportJson}>
            <FileJson /> Скачать проект (JSON)
          </MenuItem>
          <MenuSeparator />
          <MenuItem danger disabled={versions.length < 2} onSelect={remove}>
            <Trash2 /> Удалить версию
          </MenuItem>
        </MenuContent>
      </Menu>

      <NameDialog
        open={dialog === "new"}
        title="Новая версия"
        description="Копия текущей версии — например, под конкретную вакансию."
        initial={`${resume.name} — копия`}
        action="Создать"
        onClose={() => setDialog(null)}
        onSubmit={async (name) => {
          await createVersion(projectId, resume.id, name);
          toast({ title: `Версия «${name}» создана` });
        }}
      />
      <NameDialog
        open={dialog === "rename"}
        title="Название версии"
        initial={resume.name}
        action="Сохранить"
        onClose={() => setDialog(null)}
        onSubmit={(name) => useEditor.getState().update((d) => void (d.name = name))}
      />
      <HistoryDialog open={dialog === "history"} onClose={() => setDialog(null)} />
    </>
  );
}

function NameDialog(props: {
  open: boolean;
  title: string;
  description?: string;
  initial: string;
  action: string;
  onClose: () => void;
  onSubmit: (name: string) => void | Promise<void>;
}) {
  const [name, setName] = React.useState(props.initial);
  const [lastOpen, setLastOpen] = React.useState(props.open);
  if (props.open !== lastOpen) {
    setLastOpen(props.open);
    if (props.open) setName(props.initial);
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await props.onSubmit(name.trim().slice(0, 80));
    props.onClose();
  };
  return (
    <Dialog open={props.open} onOpenChange={(o) => !o && props.onClose()}>
      <DialogContent title={props.title} description={props.description}>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-label="Название" autoFocus data-testid="name-input" />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">Отмена</Button>
            </DialogClose>
            <Button type="submit" data-testid="name-submit">
              {props.action}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function HistoryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const resume = useEditor((s) => s.resume)!;
  const snaps = useLiveQuery(() => db.snapshots.where("resumeId").equals(resume.id).reverse().sortBy("createdAt"), [resume.id]) ?? [];
  const restore = async (id: string) => {
    const snap = await db.snapshots.get(id);
    if (!snap) return;
    await addSnapshot(resume, "manual", "Перед восстановлением");
    useEditor.getState().update((d) => {
      Object.assign(d, structuredClone({ ...snap.data, id: d.id, projectId: d.projectId, name: d.name }));
    });
    toast({ title: "Версия восстановлена", description: "Текущее состояние сохранено в истории — к нему можно вернуться." });
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title="История изменений"
        description="Снимки создаются каждые 5 минут работы, перед правками AI и вручную. Хранятся последние 50."
      >
        <Button
          variant="secondary"
          className="self-start"
          onClick={async () => {
            await addSnapshot(resume, "manual");
            toast({ title: "Снимок сохранён" });
          }}
          data-testid="snapshot-now"
        >
          <Save /> Сохранить снимок сейчас
        </Button>
        {snaps.length === 0 ? (
          <p className="text-sm text-ink-muted">Пока нет снимков. Первый появится через 5 минут работы или по кнопке выше.</p>
        ) : (
          <ul className="flex max-h-80 flex-col divide-y divide-line overflow-y-auto" data-testid="snapshot-list">
            {snaps.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                <span className="flex flex-col">
                  <span className="text-sm font-medium">{s.label ?? KIND[s.kind]}</span>
                  <span className="text-xs text-ink-muted">
                    {new Date(s.createdAt).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </span>
                <Button size="sm" variant="ghost" onClick={() => restore(s.id)}>
                  <RotateCcw /> Восстановить
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
