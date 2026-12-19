"use client";

import * as React from "react";
import { nanoid } from "nanoid";
import { ChevronDown, Plus, Trash2, X } from "lucide-react";
import type { Section, SectionType } from "@/lib/schema/resume";
import { useEditor } from "@/lib/store/editor-store";
import { fieldId } from "@/lib/path";
import { Button, IconButton } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { toast } from "@/components/ui/feedback";
import { AreaField, LinesField, MonthField, SelectField, TextField, useBound } from "./bind";
import { PhotoField } from "./photo-field";
import { SortableList, SortableRow, move } from "./sortable";
import { formatPeriod } from "@/lib/format";
import type { StepId } from "../steps-panel";
import { cn } from "@/lib/utils";

/** Form of one fill-in step (TASKS 6.5–6.7). `focusPath` expands the matching entry and scrolls to its field. */
export function StepForm({ step, focus }: { step: StepId; focus?: { path: string; n: number } }) {
  const resume = useEditor((s) => s.resume)!;
  const [expanded, setExpanded] = React.useState<string | null>(null);

  // sheet click → open the entry and point at the field
  React.useEffect(() => {
    if (!focus) return;
    const m = focus.path.match(/^sections\.(\d+)\.items\.(\d+)/);
    if (m) {
      const item = resume.sections[Number(m[1])]?.items[Number(m[2])];
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reacting to an external focus request
      if (item) setExpanded(item.id);
    }
    const t = setTimeout(() => {
      const el = document.getElementById(fieldId(focus.path)) ?? document.getElementById(fieldId(focus.path.replace(/\.\d+$/, "")));
      if (!el) return;
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      el.classList.add("field-flash");
      setTimeout(() => el.classList.remove("field-flash"), 1200);
    }, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on a new request
  }, [focus?.n]);

  if (step === "personal") return <PersonalForm />;
  if (step === "summary") return <SummaryForm />;
  const s = resume.sections.findIndex((x) => `section:${x.id}` === step);
  if (s < 0) return null;
  return <SectionForm s={s} section={resume.sections[s]} expanded={expanded} setExpanded={setExpanded} />;
}

/* --------------------------------- personal --------------------------------- */

const LINK_TYPES = [
  { value: "telegram", label: "Telegram" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "github", label: "GitHub" },
  { value: "behance", label: "Behance" },
  { value: "site", label: "Сайт" },
  { value: "other", label: "Другое" },
];

function PersonalForm() {
  const links = useEditor((s) => s.resume!.personal.links);
  const update = useEditor((s) => s.update);
  return (
    <div className="flex flex-col gap-4">
      <PhotoField />
      <TextField path="personal.fullName" label="Имя и фамилия" placeholder="Дилноза Каримова" required />
      <TextField path="personal.city" label="Город" placeholder="Ташкент" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <TextField path="personal.email" label="Почта" type="email" placeholder="name@mail.com" validate="email" />
        <TextField path="personal.phone" label="Телефон" type="tel" placeholder="+998 90 123-45-67" validate="phone" />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink-soft">Ссылки и соцсети</span>
        {links.map((l, i) => (
          <div key={i} className="flex items-start gap-2">
            <select
              aria-label="Тип ссылки"
              value={l.type}
              onChange={(e) => update((d) => void (d.personal.links[i].type = e.target.value as typeof l.type))}
              className="h-10 w-28 shrink-0 rounded-control border border-line-strong bg-paper px-2 text-sm"
            >
              {LINK_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <Input
              id={fieldId(`personal.links.${i}.label`)}
              aria-label="Ссылка"
              placeholder="t.me/username"
              value={l.label || l.url}
              onChange={(e) =>
                update(
                  (d) => {
                    const v = e.target.value;
                    d.personal.links[i].label = v.replace(/^https?:\/\//, "");
                    d.personal.links[i].url = /^https?:\/\//.test(v) ? v : `https://${v}`;
                  },
                  { group: `personal.links.${i}` },
                )
              }
            />
            <IconButton label="Удалить ссылку" onClick={() => update((d) => void d.personal.links.splice(i, 1))}>
              <X />
            </IconButton>
          </div>
        ))}
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={() =>
            update((d) => void d.personal.links.push({ type: d.personal.links.length ? "other" : "telegram", url: "", label: "" }))
          }
        >
          <Plus /> Добавить ссылку
        </Button>
      </div>
    </div>
  );
}

function SummaryForm() {
  const [summary] = useBound<string>("summary");
  const len = summary?.length ?? 0;
  return (
    <div className="flex flex-col gap-4">
      <TextField path="personal.title" label="Желаемая должность" placeholder="Менеджер по продажам B2B" required />
      <AreaField
        path="summary"
        label="О себе"
        ai
        rows={7}
        placeholder="Пять лет в B2B-продажах. Веду сделку от первого звонка до договора…"
        hint={
          len === 0
            ? "2–4 предложения: опыт, сильные стороны, чем полезны"
            : `${len} знаков${len > 700 ? " — лучше сократить до 300–600" : ""}`
        }
      />
    </div>
  );
}

/* --------------------------------- sections --------------------------------- */

function newItem(type: SectionType): Section["items"][number] {
  const id = nanoid();
  switch (type) {
    case "experience":
      return { id, company: "", position: "", duties: [], achievements: [] };
    case "education":
      return { id, institution: "" };
    case "courses":
    case "certificates":
      return { id, name: "" };
    case "skills":
      return { id, name: "" };
    case "languages":
      return { id, name: "", level: "B1" };
    case "projects":
      return { id, name: "", description: "", tags: [] };
    case "references":
      return { id, name: "" };
    case "custom":
      return { id, text: "" };
  }
}

function itemLabel(section: Section, i: number): { title: string; sub?: string } {
  const it = section.items[i] as Record<string, unknown>;
  switch (section.type) {
    case "experience": {
      const e = section.items[i];
      return {
        title: e.position || e.company || "Новое место работы",
        sub: [e.company, formatPeriod(e.start, e.end)].filter(Boolean).join(", "),
      };
    }
    case "education":
      return {
        title: section.items[i].institution || "Новое учебное заведение",
        sub: formatPeriod(section.items[i].start, section.items[i].end),
      };
    default:
      return { title: String(it.name || it.title || it.text || "Новая запись").slice(0, 60) };
  }
}

function SectionForm({
  s,
  section,
  expanded,
  setExpanded,
}: {
  s: number;
  section: Section;
  expanded: string | null;
  setExpanded: (id: string | null) => void;
}) {
  const update = useEditor((st) => st.update);
  const sp = `sections.${s}`;

  if (section.type === "skills") return <SkillsForm s={s} section={section} />;
  if (section.type === "languages") return <LanguagesForm s={s} section={section} />;

  const add = () => {
    const item = newItem(section.type);
    update((d) => void (d.sections[s].items as unknown[]).push(item));
    setExpanded(item.id);
  };
  const remove = (i: number) => {
    const removed = structuredClone(section.items[i]);
    update((d) => void d.sections[s].items.splice(i, 1));
    toast({
      title: `«${itemLabel(section, i).title}» удалено`,
      action: { label: "Вернуть", onClick: () => update((d) => void (d.sections[s].items as unknown[]).splice(i, 0, removed)) },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <TextField path={`${sp}.title`} label="Название раздела" />
      <SortableList
        ids={section.items.map((x) => x.id)}
        onMove={(from, to) => update((d) => move(d.sections[s].items as unknown[], from, to))}
      >
        <ul className="flex flex-col gap-2" data-testid="items">
          {section.items.map((item, i) => {
            const open = expanded === item.id;
            const { title, sub } = itemLabel(section, i);
            return (
              <SortableRow key={item.id} id={item.id} label={title} className="rounded-panel border border-line bg-paper">
                {(handle) => (
                  <>
                    <div className="flex items-center gap-1 p-1.5">
                      {handle}
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 items-center gap-2 rounded-[6px] px-1.5 py-1 text-left hover:bg-desk"
                        aria-expanded={open}
                        onClick={() => setExpanded(open ? null : item.id)}
                        data-testid="item-toggle"
                      >
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-medium">{title}</span>
                          {sub && <span className="truncate text-xs text-ink-muted">{sub}</span>}
                        </span>
                        <ChevronDown className={cn("size-4 shrink-0 text-ink-muted transition-transform", open && "rotate-180")} />
                      </button>
                      <IconButton label={`Удалить «${title}»`} size="icon-sm" onClick={() => remove(i)} data-testid="item-delete">
                        <Trash2 />
                      </IconButton>
                    </div>
                    {open && (
                      <div className="flex flex-col gap-4 border-t border-line p-3">
                        <ItemFields type={section.type} ip={`${sp}.items.${i}`} />
                      </div>
                    )}
                  </>
                )}
              </SortableRow>
            );
          })}
        </ul>
      </SortableList>
      <Button variant="secondary" onClick={add} className="self-start" data-testid="item-add">
        <Plus /> Добавить запись
      </Button>
    </div>
  );
}

function ItemFields({ type, ip }: { type: SectionType; ip: string }) {
  const two = "grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2";
  switch (type) {
    case "experience":
      return (
        <>
          <TextField path={`${ip}.position`} label="Должность" placeholder="Менеджер по продажам" />
          <div className={two}>
            <TextField path={`${ip}.company`} label="Компания" />
            <TextField path={`${ip}.city`} label="Город" />
          </div>
          <div className={two}>
            <MonthField path={`${ip}.start`} label="Начало" />
            <MonthField path={`${ip}.end`} label="Окончание" allowPresent />
          </div>
          <LinesField
            path={`${ip}.duties`}
            label="Обязанности"
            placeholder={"Вела 40 ключевых клиентов\nГотовила коммерческие предложения"}
          />
          <LinesField
            path={`${ip}.achievements`}
            label="Достижения"
            placeholder="Увеличила выручку на 34% за год"
            hint="Каждое — с новой строки. Укажите результат и цифру, если она у вас есть"
          />
        </>
      );
    case "education":
      return (
        <>
          <TextField path={`${ip}.institution`} label="Учебное заведение" />
          <div className={two}>
            <TextField path={`${ip}.degree`} label="Степень" placeholder="Бакалавр" />
            <TextField path={`${ip}.field`} label="Специальность" />
          </div>
          <div className={two}>
            <MonthField path={`${ip}.start`} label="Начало" />
            <MonthField path={`${ip}.end`} label="Окончание" allowPresent />
          </div>
          <AreaField path={`${ip}.details`} label="Подробности" rows={2} placeholder="Диплом с отличием, тема работы…" />
        </>
      );
    case "courses":
    case "certificates":
      return (
        <>
          <TextField path={`${ip}.name`} label="Название" />
          <div className={two}>
            <TextField path={`${ip}.issuer`} label="Кто выдал" />
            <MonthField path={`${ip}.date`} label="Дата" />
          </div>
          <TextField path={`${ip}.url`} label="Ссылка" validate="url" />
        </>
      );
    case "projects":
      return (
        <>
          <TextField path={`${ip}.name`} label="Название проекта" />
          <TextField path={`${ip}.role`} label="Ваша роль" />
          <AreaField path={`${ip}.description`} label="Что сделали и какой результат" rows={3} ai />
          <TextField path={`${ip}.url`} label="Ссылка" validate="url" />
        </>
      );
    case "references":
      return (
        <>
          <TextField path={`${ip}.name`} label="Имя" />
          <div className={two}>
            <TextField path={`${ip}.position`} label="Должность" />
            <TextField path={`${ip}.company`} label="Компания" />
          </div>
          <TextField path={`${ip}.contact`} label="Контакт" placeholder="Телефон или почта" />
        </>
      );
    case "custom":
      return (
        <>
          <TextField path={`${ip}.title`} label="Заголовок записи" />
          <AreaField path={`${ip}.text`} label="Текст" rows={3} />
        </>
      );
    default:
      return null;
  }
}

/* ---------------------------------- skills ---------------------------------- */

const LEVELS = [{ value: "", label: "—" }, ...[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} из 5` }))];
const GROUPS = [
  { value: "", label: "Без группы" },
  { value: "hard", label: "Профессиональные" },
  { value: "soft", label: "Личные качества" },
  { value: "tools", label: "Инструменты" },
];

function SkillsForm({ s, section }: { s: number; section: Extract<Section, { type: "skills" }> }) {
  const update = useEditor((st) => st.update);
  const [draft, setDraft] = React.useState("");
  const add = () => {
    const names = draft
      .split(/[,;\n]/)
      .map((x) => x.trim())
      .filter((x) => x && !section.items.some((k) => k.name.toLowerCase() === x.toLowerCase()));
    if (!names.length) return setDraft("");
    update((d) => void (d.sections[s].items as { id: string; name: string }[]).push(...names.map((name) => ({ id: nanoid(), name }))));
    setDraft("");
  };
  return (
    <div className="flex flex-col gap-4">
      <TextField path={`sections.${s}.title`} label="Название раздела" />
      <div className="flex gap-2">
        <Input
          id={fieldId(`sections.${s}.items`)}
          value={draft}
          aria-label="Новый навык"
          placeholder="Например: Переговоры, amoCRM"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())}
          data-testid="skill-input"
        />
        <Button variant="secondary" onClick={add}>
          Добавить
        </Button>
      </div>
      <SortableList
        ids={section.items.map((x) => x.id)}
        onMove={(from, to) => update((d) => move(d.sections[s].items as unknown[], from, to))}
      >
        <ul className="flex flex-col gap-1.5">
          {section.items.map((k, i) => (
            <SortableRow
              key={k.id}
              id={k.id}
              label={k.name}
              className="flex flex-col gap-2 rounded-control border border-line bg-paper p-1.5"
            >
              {(handle) => (
                <div className="flex flex-wrap items-center gap-1.5">
                  {handle}
                  <Input
                    id={fieldId(`sections.${s}.items.${i}.name`)}
                    value={k.name}
                    aria-label="Навык"
                    className="h-8 min-w-0 flex-1 basis-32"
                    onChange={(e) =>
                      update((d) => void ((d.sections[s].items[i] as { name: string }).name = e.target.value), { group: `skill.${k.id}` })
                    }
                  />
                  <div className="flex items-center gap-1.5">
                    <SelectField path={`sections.${s}.items.${i}.group`} label="Группа" hideLabel options={GROUPS} />
                    <SelectField path={`sections.${s}.items.${i}.level`} label="Уровень" hideLabel options={LEVELS} />
                    <IconButton
                      label={`Удалить «${k.name}»`}
                      size="icon-sm"
                      onClick={() => update((d) => void d.sections[s].items.splice(i, 1))}
                    >
                      <X />
                    </IconButton>
                  </div>
                </div>
              )}
            </SortableRow>
          ))}
        </ul>
      </SortableList>
      <p className="text-xs text-ink-muted">Уровень показывается точками в шаблонах «Корпоративный» и «Креативный».</p>
    </div>
  );
}

const LANG_LEVELS = [{ value: "native", label: "Родной" }, ...["C2", "C1", "B2", "B1", "A2", "A1"].map((v) => ({ value: v, label: v }))];

function LanguagesForm({ s, section }: { s: number; section: Extract<Section, { type: "languages" }> }) {
  const update = useEditor((st) => st.update);
  return (
    <div className="flex flex-col gap-4">
      <TextField path={`sections.${s}.title`} label="Название раздела" />
      <ul className="flex flex-col gap-2">
        {section.items.map((l, i) => (
          <li key={l.id} className="flex items-end gap-2">
            <TextField path={`sections.${s}.items.${i}.name`} label="Язык" hideLabel={i > 0} className="flex-1" />
            <div className="w-28">
              <SelectField path={`sections.${s}.items.${i}.level`} label="Уровень" hideLabel={i > 0} options={LANG_LEVELS} />
            </div>
            <IconButton label={`Удалить «${l.name || "язык"}»`} onClick={() => update((d) => void d.sections[s].items.splice(i, 1))}>
              <X />
            </IconButton>
          </li>
        ))}
      </ul>
      <Button
        variant="secondary"
        className="self-start"
        onClick={() => update((d) => void (d.sections[s].items as unknown[]).push({ id: nanoid(), name: "", level: "B1" }))}
      >
        <Plus /> Добавить язык
      </Button>
    </div>
  );
}
