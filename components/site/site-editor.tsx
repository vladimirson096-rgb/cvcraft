"use client";

import * as React from "react";
import Link from "next/link";
import { nanoid } from "nanoid";
import QRCode from "qrcode";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeft,
  Copy,
  Eye,
  EyeOff,
  FileArchive,
  Globe,
  ImagePlus,
  Loader2,
  Monitor,
  Plus,
  Smartphone,
  Tablet,
  Trash2,
  X,
} from "lucide-react";
import { db, putAsset } from "@/lib/db/local";
import { openResume, startAutosave, useEditor } from "@/lib/store/editor-store";
import type { Site } from "@/lib/schema/site";
import type { Section } from "@/lib/schema/resume";
import { SECTION_TITLES } from "@/lib/schema/resume";
import { FONTS, type FontId } from "@/lib/fonts";
import { SITE_SECTION_TITLES, SITE_TEMPLATES, defaultSite } from "@/lib/site/render";
import { exportSiteZip, publishSite, siteHtml, unpublishSite } from "@/lib/site/client";
import { useResumePages } from "@/components/resume/resume-document";
import { PrintArea } from "@/components/editor/editor-shell";
import { SortableList, SortableRow, move } from "@/components/editor/form/sortable";
import { Button, IconButton, buttonVariants } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Select } from "@/components/ui/controls";
import { Skeleton, toast } from "@/components/ui/feedback";
import { Dialog, DialogContent, DialogFooter, Popover, PopoverContent, PopoverTrigger } from "@/components/ui/overlays";
import { cn } from "@/lib/utils";

const DEVICES = [
  { id: "desktop", label: "Компьютер", width: 1280, icon: <Monitor /> },
  { id: "tablet", label: "Планшет", width: 820, icon: <Tablet /> },
  { id: "mobile", label: "Смартфон", width: 390, icon: <Smartphone /> },
] as const;
const COLORS = ["#1f3a8a", "#18202b", "#0f5446", "#6b1d2a", "#3b2a6b", "#7a3b1d", "#2343c8"];

/** Portfolio site builder (TASKS 13.1–13.5, 14.4–14.5). */
export function SiteEditor({ projectId }: { projectId: string }) {
  const project = useLiveQuery(() => db.projects.get(projectId).then((p) => p ?? null), [projectId]);
  const resume = useEditor((s) => s.resume);
  const site = useLiveQuery(
    () =>
      db.sites
        .where("projectId")
        .equals(projectId)
        .first()
        .then((s) => s ?? null),
    [projectId],
  );

  React.useEffect(() => {
    if (!project) return;
    let stop: (() => void) | undefined;
    db.resumes.get(project.activeResumeId).then((r) => {
      if (!r) return;
      openResume(r);
      stop = startAutosave(project.id);
    });
    return () => stop?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per project/version
  }, [project?.id, project?.activeResumeId]);

  // first visit: generate the site from the resume
  React.useEffect(() => {
    if (site === null && resume?.projectId === projectId) void db.sites.put(defaultSite(resume, nanoid()));
  }, [site, resume, projectId]);

  if (project === null)
    return (
      <div className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-4 px-6 py-20 text-center">
        <h1 className="text-2xl font-semibold">Проект не найден на этом устройстве</h1>
        <Link href="/dashboard" className={buttonVariants()}>
          К моим резюме
        </Link>
      </div>
    );
  if (!project || !site || !resume || resume.projectId !== projectId)
    return (
      <div className="flex flex-1 gap-4 p-6" aria-busy>
        <Skeleton className="h-full w-80" />
        <Skeleton className="h-[70vh] flex-1" />
      </div>
    );
  return <Builder site={site} projectName={project.name} />;
}

function Builder({ site, projectName }: { site: Site; projectName: string }) {
  const resume = useEditor((s) => s.resume)!;
  const [device, setDevice] = React.useState<(typeof DEVICES)[number]["id"]>("desktop");
  const [mobilePanel, setMobilePanel] = React.useState<"settings" | "preview">("preview");
  const save = (patch: Partial<Site>) => db.sites.put({ ...site, ...patch, updatedAt: Date.now() });
  const { printPages, measureNode } = useResumePages(resume);

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col" data-testid="site-editor">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-paper px-2 sm:px-3">
        <Link href={`/editor/${site.projectId}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft /> <span className="hidden sm:inline">К резюме</span>
        </Link>
        <h1 className="min-w-0 truncate text-sm font-semibold">Сайт: {projectName}</h1>
        <div className="ml-auto flex items-center gap-1">
          <div className="hidden items-center gap-0.5 rounded-control bg-desk-deep p-0.5 md:flex" role="radiogroup" aria-label="Устройство">
            {DEVICES.map((d) => (
              <IconButton
                key={d.id}
                label={d.label}
                size="icon-sm"
                role="radio"
                aria-checked={device === d.id}
                className={cn(device === d.id && "bg-paper text-ink shadow-sm")}
                onClick={() => setDevice(d.id)}
                data-testid={`device-${d.id}`}
              >
                {d.icon}
              </IconButton>
            ))}
          </div>
          <ZipButton site={site} />
          <PublishControl site={site} />
        </div>
      </div>
      <div className="flex border-b border-line bg-paper md:hidden" role="tablist">
        {(
          [
            ["settings", "Настройки"],
            ["preview", "Предпросмотр"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={mobilePanel === id}
            onClick={() => setMobilePanel(id)}
            className={cn(
              "flex-1 border-b-2 py-2.5 text-sm font-medium",
              mobilePanel === id ? "border-pen text-pen" : "border-transparent text-ink-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 md:grid-cols-[340px_minmax(0,1fr)]">
        <aside
          className={cn(
            "min-h-0 flex-col overflow-y-auto border-line bg-paper p-4 md:flex md:border-r",
            mobilePanel === "settings" ? "flex" : "hidden",
          )}
          aria-label="Настройки сайта"
        >
          <SiteSettings site={site} save={save} />
        </aside>
        <section
          className={cn("min-h-0 min-w-0 flex-col bg-desk md:flex", mobilePanel === "preview" ? "flex" : "hidden")}
          aria-label="Предпросмотр сайта"
        >
          <Preview site={site} width={DEVICES.find((d) => d.id === device)!.width} />
        </section>
      </div>
      {measureNode}
      <PrintArea pages={printPages} />
    </div>
  );
}

/* --------------------------------- preview --------------------------------- */

function Preview({ site, width }: { site: Site; width: number }) {
  const resume = useEditor((s) => s.resume)!;
  const [html, setHtml] = React.useState("");
  const box = React.useRef<HTMLDivElement>(null);
  const [avail, setAvail] = React.useState(0);

  React.useEffect(() => {
    let alive = true;
    const t = setTimeout(() => void siteHtml(resume, site).then((h) => alive && setHtml(h)), 150);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [resume, site]);

  React.useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAvail(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = avail ? Math.min(1, (avail - 32) / width) : 0;
  const height = 900;
  return (
    <div ref={box} className="flex min-h-0 flex-1 justify-center overflow-auto p-4">
      {scale > 0 && html && (
        <div
          style={{ width: width * scale, height: height * scale }}
          className="shrink-0 overflow-hidden rounded-panel border border-line bg-white shadow-sheet"
        >
          <iframe
            title="Предпросмотр сайта"
            srcDoc={html}
            sandbox="allow-scripts"
            style={{ width, height, transform: `scale(${scale})`, transformOrigin: "top left", border: 0 }}
            data-testid="site-preview"
            data-width={width}
          />
        </div>
      )}
    </div>
  );
}

/* --------------------------------- settings -------------------------------- */

function SiteSettings({ site, save }: { site: Site; save: (p: Partial<Site>) => void }) {
  const fontOptions = (Object.entries(FONTS) as [FontId, (typeof FONTS)[FontId]][])
    .filter(([, f]) => f.kind !== "mono")
    .map(([id, f]) => ({ value: id, label: f.label, style: { fontFamily: f.stack } }));
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink-soft">Шаблон сайта</span>
        <div className="grid gap-2" role="radiogroup" aria-label="Шаблон сайта">
          {SITE_TEMPLATES.map((t) => (
            <button
              key={t.id}
              role="radio"
              aria-checked={site.templateId === t.id}
              onClick={() => save({ templateId: t.id })}
              className={cn(
                "flex flex-col rounded-control border p-3 text-left",
                site.templateId === t.id ? "border-pen bg-pen-soft" : "border-line hover:border-line-strong",
              )}
              data-testid={`site-template-${t.id}`}
            >
              <span className="text-sm font-medium">{t.name}</span>
              <span className="text-xs text-ink-muted">{t.note}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink-soft">Цвет</span>
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Основной цвет">
          {COLORS.map((c) => (
            <button
              key={c}
              role="radio"
              aria-checked={site.theme.primary === c}
              aria-label={c}
              onClick={() => save({ theme: { ...site.theme, primary: c } })}
              className={cn(
                "size-8 rounded-full border-2",
                site.theme.primary === c ? "border-pen ring-2 ring-pen/30" : "border-transparent",
              )}
              style={{ background: c }}
            />
          ))}
          <input
            type="color"
            aria-label="Свой цвет"
            value={site.theme.primary}
            onChange={(e) => save({ theme: { ...site.theme, primary: e.target.value } })}
            className="size-8 cursor-pointer rounded-full border-0 bg-transparent p-0"
          />
        </div>
      </div>

      <Field label="Шрифт заголовков">
        <Select
          value={site.theme.fontHeading}
          onValueChange={(v) => save({ theme: { ...site.theme, fontHeading: v } })}
          options={fontOptions}
        />
      </Field>
      <Field label="Шрифт текста">
        <Select value={site.theme.fontBody} onValueChange={(v) => save({ theme: { ...site.theme, fontBody: v } })} options={fontOptions} />
      </Field>
      <Field label="Анимация появления">
        <Select
          value={site.animations}
          onValueChange={(v) => save({ animations: v as Site["animations"] })}
          options={[
            { value: "none", label: "Без анимации" },
            { value: "fade", label: "Плавное появление" },
            { value: "slide", label: "Подъём снизу" },
          ]}
        />
      </Field>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink-soft">Секции и порядок</span>
        <SortableList
          ids={site.sections.map((s) => s.id)}
          onMove={(from, to) =>
            save({
              sections: (() => {
                const a = [...site.sections];
                move(a, from, to);
                return a;
              })(),
            })
          }
        >
          <ul className="flex flex-col gap-1" data-testid="site-sections">
            {site.sections.map((s, i) => (
              <SortableRow
                key={s.id}
                id={s.id}
                label={SITE_SECTION_TITLES[s.type]}
                className="flex items-center gap-1 rounded-control border border-line bg-paper p-1"
              >
                {(handle) => (
                  <>
                    {handle}
                    <span className={cn("flex-1 text-sm", s.hidden && "text-ink-faint line-through")}>{SITE_SECTION_TITLES[s.type]}</span>
                    <IconButton
                      label={s.hidden ? `Показать «${SITE_SECTION_TITLES[s.type]}»` : `Скрыть «${SITE_SECTION_TITLES[s.type]}»`}
                      size="icon-sm"
                      onClick={() => save({ sections: site.sections.map((x, j) => (j === i ? { ...x, hidden: !x.hidden } : x)) })}
                    >
                      {s.hidden ? <EyeOff /> : <Eye />}
                    </IconButton>
                  </>
                )}
              </SortableRow>
            ))}
          </ul>
        </SortableList>
      </div>
      <ProjectsEditor />
    </div>
  );
}

/* ------------------------------ project gallery ------------------------------ */

async function compressCover(file: File) {
  const img = await createImageBitmap(file);
  const w = Math.min(1200, img.width);
  const h = Math.round((img.height / img.width) * w);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d")!.drawImage(img, 0, 0, w, h);
  const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), "image/jpeg", 0.84));
  return { blob, w, h };
}

/** Gallery of projects = the resume's «Проекты» section (TASKS 13.4). */
function ProjectsEditor() {
  const resume = useEditor((s) => s.resume)!;
  const update = useEditor((s) => s.update);
  const sIndex = resume.sections.findIndex((s) => s.type === "projects");
  const section = resume.sections[sIndex] as Extract<Section, { type: "projects" }> | undefined;

  const add = () =>
    update((d) => {
      let i = d.sections.findIndex((s) => s.type === "projects");
      if (i < 0) {
        d.sections.push({ id: nanoid(), type: "projects", title: SECTION_TITLES.projects, hidden: false, items: [] });
        i = d.sections.length - 1;
      }
      (d.sections[i].items as unknown[]).push({ id: nanoid(), name: "Новый проект", description: "", tags: [] });
    });
  const set = (i: number, patch: Record<string, unknown>, group?: string) =>
    update((d) => void Object.assign(d.sections[sIndex].items[i], patch), group ? { group } : undefined);

  return (
    <div className="flex flex-col gap-3">
      <span className="text-sm font-medium text-ink-soft">Галерея проектов</span>
      {section?.items.map((p, i) => (
        <div key={p.id} className="flex flex-col gap-2 rounded-panel border border-line p-3" data-testid="site-project">
          <div className="flex items-center gap-2">
            <label
              className="grid size-14 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-control bg-desk-deep text-ink-faint"
              title="Обложка"
            >
              <CoverThumb assetId={p.cover?.assetId} />
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                aria-label={`Обложка проекта «${p.name}»`}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const { blob, w, h } = await compressCover(f);
                  const assetId = await putAsset(resume.projectId, blob, w, h);
                  set(i, { cover: { assetId, crop: "square" } });
                }}
              />
            </label>
            <Input value={p.name} aria-label="Название проекта" onChange={(e) => set(i, { name: e.target.value }, `proj.${p.id}.name`)} />
            <IconButton
              label={`Удалить «${p.name}»`}
              size="icon-sm"
              onClick={() => update((d) => void d.sections[sIndex].items.splice(i, 1))}
            >
              <Trash2 />
            </IconButton>
          </div>
          <Textarea
            rows={2}
            value={p.description}
            aria-label="Описание"
            placeholder="Что сделали и какой результат"
            onChange={(e) => set(i, { description: e.target.value }, `proj.${p.id}.desc`)}
          />
          <Input
            value={p.url ?? ""}
            aria-label="Ссылка"
            placeholder="https://…"
            onChange={(e) => set(i, { url: e.target.value }, `proj.${p.id}.url`)}
          />
          <Input
            value={p.tags.join(", ")}
            aria-label="Теги через запятую"
            placeholder="Теги через запятую"
            onChange={(e) =>
              set(
                i,
                {
                  tags: e.target.value
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean),
                },
                `proj.${p.id}.tags`,
              )
            }
          />
        </div>
      ))}
      <Button variant="secondary" className="self-start" onClick={add} data-testid="site-project-add">
        <Plus /> Добавить проект
      </Button>
      <p className="text-xs text-ink-muted">Проекты сохраняются в резюме, раздел «Проекты».</p>
    </div>
  );
}

function CoverThumb({ assetId }: { assetId?: string }) {
  const blob = useLiveQuery(async () => (assetId ? ((await db.assets.get(assetId))?.blob ?? null) : null), [assetId]);
  const url = React.useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);
  React.useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  // eslint-disable-next-line @next/next/no-img-element -- blob URL
  return url ? <img src={url} alt="" className="size-full object-cover" /> : <ImagePlus className="size-5" />;
}

/* ------------------------------- ZIP & publish ------------------------------- */

function ZipButton({ site }: { site: Site }) {
  const [busy, setBusy] = React.useState(false);
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={busy}
      data-testid="site-zip"
      onClick={async () => {
        setBusy(true);
        try {
          const { withPdf } = await exportSiteZip(useEditor.getState().resume!, site);
          toast({
            title: "Архив сайта скачан",
            description: withPdf ? undefined : "PDF резюме не вошёл в архив: сервер не смог его собрать.",
          });
        } catch (e) {
          toast({ title: "Архив не собран", description: (e as Error).message, tone: "danger" });
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Loader2 className="animate-spin" /> : <FileArchive />}
      <span className="hidden sm:inline">ZIP</span>
    </Button>
  );
}

function PublishControl({ site }: { site: Site }) {
  const [busy, setBusy] = React.useState<null | "publish" | "unpublish">(null);
  const [confirmOff, setConfirmOff] = React.useState(false);
  const url = site.publish ? `${typeof window === "undefined" ? "" : window.location.origin}/p/${site.publish.slug}` : "";
  const [qr, setQr] = React.useState("");
  React.useEffect(() => {
    if (url) void QRCode.toDataURL(url, { margin: 1, width: 160 }).then(setQr);
  }, [url]);

  const publish = async () => {
    setBusy("publish");
    try {
      await publishSite(useEditor.getState().resume!, site);
      toast({ title: site.publish ? "Сайт обновлён" : "Сайт опубликован" });
    } catch (e) {
      toast({ title: "Не опубликовано", description: (e as Error).message, tone: "danger" });
    } finally {
      setBusy(null);
    }
  };
  const unpublish = async () => {
    setBusy("unpublish");
    try {
      await unpublishSite(site);
      setConfirmOff(false);
      toast({ title: "Сайт снят с публикации", description: "Ссылка больше не открывается." });
    } catch (e) {
      toast({ title: "Не удалось снять с публикации", description: (e as Error).message, tone: "danger" });
    } finally {
      setBusy(null);
    }
  };

  if (!site.publish)
    return (
      <Button size="sm" onClick={publish} disabled={!!busy} data-testid="site-publish">
        {busy ? <Loader2 className="animate-spin" /> : <Globe />} Опубликовать
      </Button>
    );
  return (
    <>
      <Popover>
        <PopoverTrigger asChild>
          <Button size="sm" data-testid="site-published">
            <Globe /> Опубликован
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80">
          <div className="flex flex-col gap-3">
            <Input readOnly value={url} aria-label="Ссылка на сайт" data-testid="site-url" />
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigator.clipboard.writeText(url).then(() => toast({ title: "Ссылка скопирована" }))}
              >
                <Copy /> Скопировать
              </Button>
              <a href={url} target="_blank" rel="noreferrer" className={buttonVariants({ size: "sm", variant: "ghost" })}>
                Открыть
              </a>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
            {qr && <img src={qr} alt="QR-код ссылки на сайт" width={140} height={140} className="self-center rounded-control" />}
            <div className="flex justify-between gap-2 border-t border-line pt-3">
              <Button size="sm" variant="ghost" onClick={() => setConfirmOff(true)} data-testid="site-unpublish">
                <X /> Снять с публикации
              </Button>
              <Button size="sm" onClick={publish} disabled={!!busy} data-testid="site-update">
                {busy === "publish" && <Loader2 className="animate-spin" />} Обновить
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
      <Dialog open={confirmOff} onOpenChange={setConfirmOff}>
        <DialogContent
          title="Снять сайт с публикации?"
          description="Ссылка перестанет открываться. Опубликовать снова можно в любой момент, но адрес будет новым."
        >
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirmOff(false)}>
              Оставить
            </Button>
            <Button variant="danger" onClick={unpublish} disabled={!!busy} data-testid="site-unpublish-confirm">
              Снять с публикации
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
