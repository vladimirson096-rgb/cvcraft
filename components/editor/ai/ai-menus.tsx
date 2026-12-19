"use client";

import * as React from "react";
import { Copy, Download, FileSearch, Languages, Loader2, Mail, Sparkles, Wand2 } from "lucide-react";
import { useEditor } from "@/lib/store/editor-store";
import { postAI, AIRequestError } from "@/lib/ai/client";
import type { Resume } from "@/lib/schema/resume";
import { Button, IconButton } from "@/components/ui/button";
import { Textarea, Field } from "@/components/ui/field";
import { Select } from "@/components/ui/controls";
import { toast } from "@/components/ui/feedback";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/overlays";
import { requestChanges, resumeInput, useAI } from "./ai-review";
import { useVacancyDraft } from "../vacancy/vacancy-state";

const TONES = [
  { value: "business", label: "Деловой" },
  { value: "confident", label: "Уверенный" },
  { value: "friendly", label: "Дружелюбный" },
  { value: "concise", label: "Лаконичный" },
] as const;

function run(mode: "improve" | "fix" | "tone", paths?: string[], tone?: string, scopeTitle = "резюме") {
  const resume = useEditor.getState().resume!;
  const label = mode === "fix" ? "Исправляем ошибки" : mode === "tone" ? "Меняем тон" : "Улучшаем формулировки";
  const title = mode === "fix" ? `Исправления: ${scopeTitle}` : mode === "tone" ? `Новый тон: ${scopeTitle}` : `Улучшения: ${scopeTitle}`;
  return requestChanges(label, "/api/ai/improve", { resume: resumeInput(resume), mode, tone, paths }, { title });
}

/** AI menu for one step / section / field (TASKS 9.1). */
export function AIMenu({ paths, scopeTitle, compact }: { paths?: string[]; scopeTitle: string; compact?: boolean }) {
  const busy = useAI((s) => !!s.busy);
  const trigger = compact ? (
    <IconButton label={`AI: ${scopeTitle}`} size="icon-sm" disabled={busy} data-testid="ai-field">
      <Sparkles />
    </IconButton>
  ) : (
    <Button variant="secondary" size="sm" disabled={busy} data-testid="ai-step">
      <Sparkles /> AI
    </Button>
  );
  return (
    <Menu>
      <MenuTrigger asChild>{trigger}</MenuTrigger>
      <MenuContent className="w-60">
        <MenuLabel>{scopeTitle}</MenuLabel>
        <MenuItem onSelect={() => run("improve", paths, undefined, scopeTitle)} data-testid="ai-improve">
          <Wand2 /> Улучшить формулировки
        </MenuItem>
        <MenuItem onSelect={() => run("fix", paths, undefined, scopeTitle)} data-testid="ai-fix">
          <FileSearch /> Исправить ошибки
        </MenuItem>
        <MenuSeparator />
        <MenuLabel>Сменить тон</MenuLabel>
        {TONES.map((t) => (
          <MenuItem key={t.value} onSelect={() => run("tone", paths, t.value, scopeTitle)}>
            {t.label}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

/** AI tab of the right panel: whole resume, translation, cover letter (TASKS 9.4–9.6). */
export function AIPanel() {
  const busy = useAI((s) => s.busy);
  const [target, setTarget] = React.useState<"en" | "uz" | "ru">("en");
  const [tone, setTone] = React.useState("business");

  const translate = () => {
    const resume = useEditor.getState().resume!;
    const name = { en: "English", uz: "O‘zbekcha", ru: "Русская" }[target];
    requestChanges(
      "Переводим резюме",
      "/api/ai/translate",
      { resume: resumeInput(resume), target },
      { title: `Перевод: ${name}`, target: { kind: "new-version", name: `${resume.name} — ${name}`, patch: { locale: target } } },
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-ink-soft">
        AI предлагает правки как сравнение «было — стало». Применяются только отмеченные; новые факты помечаются и не отмечаются сами.
      </p>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink-soft">Всё резюме</span>
        <Button variant="secondary" className="justify-start" disabled={!!busy} onClick={() => run("improve")} data-testid="ai-improve-all">
          <Wand2 /> Улучшить формулировки
        </Button>
        <Button variant="secondary" className="justify-start" disabled={!!busy} onClick={() => run("fix")}>
          <FileSearch /> Исправить ошибки
        </Button>
        <div className="flex gap-2">
          <Select value={tone} onValueChange={setTone} options={TONES.map((t) => ({ value: t.value, label: t.label }))} aria-label="Тон" />
          <Button variant="secondary" disabled={!!busy} onClick={() => run("tone", undefined, tone)}>
            Сменить тон
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink-soft">Перевод в новую версию</span>
        <div className="flex gap-2">
          <Select
            value={target}
            onValueChange={(v) => setTarget(v as typeof target)}
            options={[
              { value: "en", label: "Английский" },
              { value: "uz", label: "Узбекский (латиница)" },
              { value: "ru", label: "Русский" },
            ]}
            aria-label="Язык перевода"
          />
          <Button variant="secondary" disabled={!!busy} onClick={translate} data-testid="ai-translate">
            <Languages /> Перевести
          </Button>
        </div>
        <p className="text-xs text-ink-muted">Текущая версия не меняется — перевод сохранится отдельной версией.</p>
      </div>
      <CoverLetterButton />
      {busy && (
        <p className="flex items-center gap-2 text-sm text-ink-muted">
          <Loader2 className="size-4 animate-spin" /> {busy}…
        </p>
      )}
    </div>
  );
}

function CoverLetterButton() {
  const draft = useVacancyDraft((s) => s.text);
  const [open, setOpen] = React.useState(false);
  const [vacancy, setVacancy] = React.useState("");
  const [tone, setTone] = React.useState("business");
  const [length, setLength] = React.useState<"short" | "medium">("medium");
  const [letter, setLetter] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [warnings, setWarnings] = React.useState<string[]>([]);

  const generate = async () => {
    setLoading(true);
    try {
      const resume = useEditor.getState().resume as Resume;
      const r = await postAI<{ letter: string; warnings: string[] }>("/api/ai/cover-letter", {
        resume: resumeInput(resume),
        vacancyText: vacancy,
        tone,
        length,
      });
      setLetter(r.letter);
      setWarnings(r.warnings);
    } catch (e) {
      toast({ title: "Письмо не получилось", description: e instanceof AIRequestError ? e.message : "Повторите запрос.", tone: "danger" });
    } finally {
      setLoading(false);
    }
  };
  const download = async () => {
    const { letterDocx } = await import("@/lib/export/docx");
    const blob = await letterDocx(useEditor.getState().resume!, letter);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Сопроводительное письмо.docx";
    a.click();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant="secondary"
        className="justify-start"
        onClick={() => {
          if (!vacancy) setVacancy(draft);
          setOpen(true);
        }}
        data-testid="cover-letter-open"
      >
        <Mail /> Сопроводительное письмо
      </Button>
      <DialogContent
        title="Сопроводительное письмо"
        description="Письмо опирается только на факты из резюме и связывает их с требованиями вакансии."
        wide
      >
        <Field label="Текст вакансии">
          <Textarea
            rows={5}
            value={vacancy}
            onChange={(e) => setVacancy(e.target.value)}
            placeholder="Вставьте описание вакансии"
            data-testid="cover-vacancy"
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Select
            value={tone}
            onValueChange={setTone}
            options={TONES.map((t) => ({ value: t.value, label: t.label }))}
            aria-label="Тон письма"
          />
          <Select
            value={length}
            onValueChange={(v) => setLength(v as typeof length)}
            options={[
              { value: "short", label: "Короткое, до 120 слов" },
              { value: "medium", label: "Обычное, 150–250 слов" },
            ]}
            aria-label="Длина письма"
          />
          <Button onClick={generate} disabled={loading || vacancy.trim().length < 30} data-testid="cover-generate">
            {loading ? <Loader2 className="animate-spin" /> : <Sparkles />} {letter ? "Ещё вариант" : "Написать"}
          </Button>
        </div>
        {letter && (
          <>
            <Field label="Письмо — можно править">
              <Textarea rows={10} value={letter} onChange={(e) => setLetter(e.target.value)} data-testid="cover-letter" />
            </Field>
            {warnings.map((w) => (
              <p key={w} className="text-sm text-danger">
                {w}
              </p>
            ))}
            <DialogFooter>
              <Button
                variant="secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(letter);
                  toast({ title: "Письмо скопировано" });
                }}
              >
                <Copy /> Скопировать
              </Button>
              <Button onClick={download}>
                <Download /> Скачать DOCX
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
