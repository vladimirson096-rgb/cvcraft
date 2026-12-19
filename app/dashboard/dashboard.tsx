"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Copy, FolderOpen, MoreHorizontal, PenLine, Trash2 } from "lucide-react";
import { db, deleteProject, duplicateProject, renameProject, restoreProject, type Project } from "@/lib/db/local";
import type { Resume } from "@/lib/schema/resume";
import { ResumeThumb } from "@/components/resume/resume-document";
import { CreateFromDemoButton, CreateResumeButton, ImportJsonButton, ImportResumeButton } from "@/components/app/project-actions";
import { Button, IconButton } from "@/components/ui/button";
import { InlineRename } from "@/components/app/inline-rename";
import { Skeleton, toast } from "@/components/ui/feedback";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/overlays";
import { formatRelative, pluralRu } from "@/lib/format";

type Row = { project: Project; resume?: Resume; versions: number };

function useProjects(): Row[] | undefined {
  return useLiveQuery(async () => {
    const projects = await db.projects.orderBy("updatedAt").reverse().toArray();
    const resumes = await db.resumes.toArray();
    return projects.map((project) => {
      const own = resumes.filter((r) => r.projectId === project.id);
      return { project, resume: own.find((r) => r.id === project.activeResumeId) ?? own[0], versions: own.length };
    });
  });
}

/** Current time rounded to the minute; re-renders once a minute so «5 минут назад» stays true. */
const subscribeMinute = (cb: () => void) => {
  const t = setInterval(cb, 15_000);
  return () => clearInterval(t);
};
const minuteNow = () => Math.floor(Date.now() / 60_000) * 60_000;
function useNow() {
  return React.useSyncExternalStore(subscribeMinute, minuteNow, () => 0);
}

export function Dashboard() {
  const rows = useProjects();
  const now = useNow();
  const [deleting, setDeleting] = React.useState<Project | null>(null);

  const confirmDelete = async () => {
    if (!deleting) return;
    const backup = await deleteProject(deleting.id);
    setDeleting(null);
    if (backup)
      toast({
        title: `«${backup.project.name}» удалено`,
        action: { label: "Вернуть", onClick: () => restoreProject(backup) },
      });
  };

  return (
    <section className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold sm:text-3xl">Мои резюме</h1>
          {rows && rows.length > 0 && (
            <p className="text-sm text-ink-muted" data-testid="project-count">
              {rows.length} {pluralRu(rows.length, ["проект", "проекта", "проектов"])} на этом устройстве
            </p>
          )}
        </div>
        {rows && rows.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <ImportJsonButton />
            <ImportResumeButton />
            <CreateResumeButton />
          </div>
        )}
      </div>

      {rows === undefined ? (
        <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" aria-busy>
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="flex flex-col gap-3">
              <Skeleton className="aspect-[210/297] w-full rounded-paper" />
              <Skeleton className="h-4 w-3/4" />
            </li>
          ))}
        </ul>
      ) : rows.length === 0 ? (
        <EmptyState />
      ) : (
        <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" data-testid="project-grid">
          {rows.map((row) => (
            <ProjectCard key={row.project.id} row={row} now={now} onDelete={() => setDeleting(row.project)} />
          ))}
        </ul>
      )}

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        {deleting && (
          <DialogContent
            title={`Удалить «${deleting.name}»?`}
            description="Проект и все его версии удалятся с этого устройства. Сразу после удаления его можно вернуть из уведомления."
          >
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="secondary">Оставить</Button>
              </DialogClose>
              <Button variant="danger" onClick={confirmDelete} data-testid="confirm-delete">
                <Trash2 /> Удалить
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}

function ProjectCard({ row, now, onDelete }: { row: Row; now: number; onDelete: () => void }) {
  const { project, resume, versions } = row;
  const router = useRouter();
  const [editing, setEditing] = React.useState(false);
  const href = `/editor/${project.id}`;

  const duplicate = async () => {
    const id = await duplicateProject(project.id);
    if (id) toast({ title: "Копия создана", description: `«${project.name} (копия)»` });
  };

  return (
    <li className="group flex min-w-0 flex-col gap-3" data-testid="project-card">
      <Link
        href={href}
        className="block rounded-paper transition-transform duration-150 group-hover:-translate-y-0.5 focus-visible:outline-offset-4"
        aria-hidden
        tabIndex={-1}
      >
        {resume ? <ResumeThumb resume={resume} /> : <div className="aspect-[210/297] w-full rounded-paper bg-paper shadow-sheet" />}
      </Link>
      <div className="flex items-start gap-1">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {editing ? (
            <InlineRename
              initial={project.name}
              onDone={async (name) => {
                setEditing(false);
                if (name !== null && name !== project.name) await renameProject(project.id, name);
              }}
            />
          ) : (
            <Link href={href} className="truncate rounded-[4px] font-medium hover:text-pen" data-testid="project-name">
              {project.name}
            </Link>
          )}
          <span className="text-xs text-ink-muted">
            {formatRelative(project.updatedAt, now)}
            {versions > 1 && `, ${versions} ${pluralRu(versions, ["версия", "версии", "версий"])}`}
          </span>
        </div>
        <Menu>
          <MenuTrigger asChild>
            <IconButton label={`Действия с «${project.name}»`} size="icon-sm" className="-mr-1.5" data-testid="project-menu">
              <MoreHorizontal />
            </IconButton>
          </MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => router.push(href)}>
              <FolderOpen /> Открыть
            </MenuItem>
            <MenuItem onSelect={() => setTimeout(() => setEditing(true), 0)}>
              <PenLine /> Переименовать
            </MenuItem>
            <MenuItem onSelect={duplicate}>
              <Copy /> Дублировать
            </MenuItem>
            <MenuSeparator />
            <MenuItem danger onSelect={onDelete}>
              <Trash2 /> Удалить
            </MenuItem>
          </MenuContent>
        </Menu>
      </div>
    </li>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 rounded-panel border border-dashed border-line-strong px-6 py-14 text-center">
      <div className="relative h-36 w-40" aria-hidden>
        <div className="absolute top-2 left-4 h-32 w-[90px] -rotate-6 rounded-paper bg-paper shadow-sheet" />
        <div className="absolute top-0 left-12 flex h-32 w-[90px] rotate-3 flex-col gap-2 rounded-paper bg-paper p-3 shadow-sheet">
          <div className="h-2 w-3/4 rounded-sm bg-line" />
          <div className="h-1.5 w-1/2 rounded-sm bg-marker" />
          <div className="mt-2 h-1.5 w-full rounded-sm bg-line" />
          <div className="h-1.5 w-5/6 rounded-sm bg-line" />
        </div>
      </div>
      <div className="flex max-w-md flex-col gap-2">
        <h2 className="text-xl font-semibold">Пока ни одного резюме</h2>
        <p className="text-ink-muted">
          Начните с пустого листа, загрузите готовое резюме или откройте пример, чтобы посмотреть, как всё устроено.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <CreateResumeButton />
        <ImportResumeButton />
        <CreateFromDemoButton />
      </div>
      <ImportJsonButton size="sm" />
    </div>
  );
}
