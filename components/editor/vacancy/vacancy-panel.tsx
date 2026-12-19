"use client";

import * as React from "react";
import { nanoid } from "nanoid";
import { Check, FileUp, GraduationCap, Loader2, Minus, Sparkles, Wand2, X } from "lucide-react";
import type { Requirement, VacancyAnalysis } from "@/lib/schema/vacancy";
import { db } from "@/lib/db/local";
import { useEditor } from "@/lib/store/editor-store";
import { postAI, AIRequestError } from "@/lib/ai/client";
import { extractText } from "@/lib/files";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/controls";
import { Badge, toast } from "@/components/ui/feedback";
import { requestChanges, resumeInput, useAI } from "../ai/ai-review";
import { TrainerButton } from "./trainer";
import { useVacancyDraft } from "./vacancy-state";
import { cn } from "@/lib/utils";

/** Load the latest vacancy of the project into the draft store (called by the editor, always mounted). */
export function useProjectVacancy(projectId: string) {
  React.useEffect(() => {
    let cancelled = false;
    useVacancyDraft.setState({ vacancyId: undefined, text: "", analysis: undefined, activeReq: undefined });
    db.vacancies
      .where("projectId")
      .equals(projectId)
      .sortBy("createdAt")
      .then((list) => {
        const v = list.at(-1);
        if (!cancelled && v) useVacancyDraft.setState({ vacancyId: v.id, text: v.text, analysis: v.analysis });
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);
}

/** Vacancy text, match analysis, ATS advice, adaptation and the trainer hand-off (TASKS 10, 11). */
export function VacancyPanel() {
  const projectId = useEditor((s) => s.resume!.projectId);
  const { text, analysis, vacancyId, highlight } = useVacancyDraft();
  const [loading, setLoading] = React.useState(false);
  const busy = useAI((s) => !!s.busy);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const persist = React.useCallback(
    async (patch: { text?: string; analysis?: VacancyAnalysis; source?: "text" | "pdf" | "docx" }) => {
      const s = useVacancyDraft.getState();
      if (s.vacancyId)
        await db.vacancies.update(s.vacancyId, {
          ...patch,
          ...(patch.analysis ? { title: patch.analysis.title, company: patch.analysis.company } : {}),
        });
      else {
        const id = nanoid();
        await db.vacancies.add({
          id,
          projectId,
          title: patch.analysis?.title ?? "Вакансия",
          text: patch.text ?? s.text,
          source: patch.source ?? "text",
          analysis: patch.analysis,
          createdAt: Date.now(),
        });
        useVacancyDraft.setState({ vacancyId: id });
      }
    },
    [projectId],
  );

  const onText = (v: string) => {
    useVacancyDraft.setState({ text: v, analysis: undefined });
    void persist({ text: v });
  };

  const onFile = async (file?: File) => {
    if (!file) return;
    try {
      const r = await extractText(file);
      if (r.warning === "scan")
        toast({
          title: "Похоже на скан",
          description: "Текст в файле почти не распознан. Вставьте текст вакансии вручную.",
          tone: "danger",
        });
      useVacancyDraft.setState({ text: r.text, analysis: undefined });
      await persist({ text: r.text, source: r.kind });
    } catch (e) {
      toast({ title: "Файл не прочитан", description: (e as Error).message, tone: "danger" });
    }
  };

  const analyze = async () => {
    setLoading(true);
    try {
      const resume = useEditor.getState().resume!;
      const r = await postAI<VacancyAnalysis & { provider: string; fallback?: boolean }>("/api/ai/analyze-vacancy", {
        resume: resumeInput(resume),
        vacancyText: text,
      });
      const result: VacancyAnalysis = {
        title: r.title,
        company: r.company,
        score: r.score,
        requirements: r.requirements,
        ats: r.ats,
        keywords: r.keywords,
      };
      useVacancyDraft.setState({ analysis: result, highlight: true });
      await persist({ analysis: result });
      if (r.fallback)
        toast({ title: "Ответил запасной провайдер", description: `Анализ выполнен через ${r.provider === "groq" ? "Groq" : "Gemini"}.` });
    } catch (e) {
      toast({
        title: "Анализ не выполнен",
        description: e instanceof AIRequestError ? e.message : "Повторите запрос.",
        tone: "danger",
        action: { label: "Повторить", onClick: analyze },
      });
    } finally {
      setLoading(false);
    }
  };

  const adapt = () => {
    if (!analysis) return;
    const resume = useEditor.getState().resume!;
    const missing = analysis.requirements.filter((r) => r.status === "missing").map((r) => r.text);
    requestChanges(
      "Адаптируем резюме",
      "/api/ai/adapt",
      { resume: resumeInput(resume), vacancyText: text, missing },
      {
        title: `Адаптация под «${analysis.title}»`,
        target: { kind: "new-version", name: `Под вакансию: ${analysis.title}`.slice(0, 80), patch: { vacancyId } },
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <Field label="Текст вакансии" hint="Вставьте описание целиком: обязанности, требования, условия.">
        <Textarea
          rows={7}
          value={text}
          onChange={(e) => onText(e.target.value)}
          placeholder="Менеджер по ключевым клиентам. Требования: опыт B2B-продаж от 3 лет…"
          data-testid="vacancy-text"
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button onClick={analyze} disabled={loading || busy || text.trim().length < 30} data-testid="vacancy-analyze">
          {loading ? <Loader2 className="animate-spin" /> : <Sparkles />} {analysis ? "Проверить заново" : "Проверить совпадение"}
        </Button>
        <Button variant="ghost" onClick={() => fileRef.current?.click()}>
          <FileUp /> Из файла
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.docx"
          className="sr-only"
          tabIndex={-1}
          data-testid="vacancy-file"
          aria-label="Файл вакансии PDF или DOCX"
          onChange={(e) => (onFile(e.target.files?.[0]), (e.target.value = ""))}
        />
      </div>

      {analysis && (
        <div className="flex flex-col gap-5 border-t border-line pt-4" data-testid="vacancy-result">
          <ScoreHeader analysis={analysis} />
          <Switch label="Подсветка на листе" checked={highlight} onCheckedChange={(v) => useVacancyDraft.setState({ highlight: v })} />
          <RequirementList analysis={analysis} />
          {analysis.ats.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">Рекомендации для ATS</h3>
              <ul className="flex flex-col gap-1.5">
                {analysis.ats.map((a) => (
                  <li key={a.id} className="flex gap-2 text-sm">
                    <span
                      className={cn(
                        "mt-1.5 size-2 shrink-0 rounded-full",
                        a.severity === "high" ? "bg-danger" : a.severity === "medium" ? "bg-warning" : "bg-ink-faint",
                      )}
                      aria-hidden
                    />
                    <span>{a.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {analysis.keywords.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">Ключевые слова вакансии</h3>
              <div className="flex flex-wrap gap-1.5">
                {analysis.keywords.map((k) => (
                  <Badge key={k.word} tone={k.inResume ? "match" : "neutral"}>
                    {k.inResume ? <Check /> : null}
                    {k.word}
                  </Badge>
                ))}
              </div>
            </section>
          )}
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={adapt} disabled={busy} data-testid="vacancy-adapt">
              <Wand2 /> Адаптировать резюме под вакансию
            </Button>
            <p className="text-xs text-ink-muted">
              Создаст новую версию: AI переформулирует ваш опыт языком вакансии, но не впишет навыки, которых у вас нет.
            </p>
            <TrainerButton analysis={analysis} vacancyText={text} />
          </div>
        </div>
      )}
    </div>
  );
}

function ScoreHeader({ analysis }: { analysis: VacancyAnalysis }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const color = analysis.score >= 75 ? "#3f8f2a" : analysis.score >= 50 ? "#c49000" : "#c8322b";
  return (
    <div className="flex items-center gap-4">
      <svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label={`Совпадение ${analysis.score}%`}>
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--desk-deep)" strokeWidth="6" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${(c * analysis.score) / 100} ${c}`}
          transform="rotate(-90 32 32)"
        />
        <text x="32" y="37" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--ink)">
          {analysis.score}%
        </text>
      </svg>
      <div className="flex min-w-0 flex-col">
        <span className="font-semibold" data-testid="vacancy-title">
          {analysis.title || "Вакансия"}
        </span>
        {analysis.company && <span className="text-sm text-ink-muted">{analysis.company}</span>}
        <span className="text-xs text-ink-muted">Обязательные требования весят вдвое больше желательных</span>
      </div>
    </div>
  );
}

const STATUS = {
  matched: { label: "Есть в резюме", icon: <Check className="size-3.5 text-match-ink" /> },
  partial: { label: "Частично", icon: <Minus className="size-3.5 text-warning" /> },
  missing: { label: "Не хватает", icon: <X className="size-3.5 text-danger" /> },
} as const;

function RequirementList({ analysis }: { analysis: VacancyAnalysis }) {
  const activeReq = useVacancyDraft((s) => s.activeReq);
  const groups = (["matched", "partial", "missing"] as const)
    .map((st) => [st, analysis.requirements.filter((r) => r.status === st)] as const)
    .filter(([, l]) => l.length);
  const scrollTo = (r: Requirement) => {
    const path = r.evidence?.[0]?.path;
    if (!path) return;
    const el = document.querySelector(`[data-testid="sheet-scroll"] [data-path="${CSS.escape(path)}"]`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  return (
    <div className="flex flex-col gap-4">
      {groups.map(([st, list]) => (
        <section key={st} className="flex flex-col gap-1.5" data-testid={`req-${st}`}>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            {STATUS[st].icon}
            {STATUS[st].label} <span className="font-normal text-ink-muted">{list.length}</span>
          </h3>
          <ul className="flex flex-col gap-0.5">
            {list.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className={cn(
                    "flex w-full items-start gap-2 rounded-[6px] px-2 py-1 text-left text-sm hover:bg-desk",
                    activeReq === r.id && "bg-marker-soft",
                  )}
                  onMouseEnter={() => useVacancyDraft.setState({ activeReq: r.id })}
                  onMouseLeave={() => useVacancyDraft.setState({ activeReq: undefined })}
                  onFocus={() => useVacancyDraft.setState({ activeReq: r.id })}
                  onBlur={() => useVacancyDraft.setState({ activeReq: undefined })}
                  onClick={() => scrollTo(r)}
                  disabled={st === "missing"}
                >
                  <span className="flex-1">{r.text}</span>
                  {r.kind === "must" && <span className="shrink-0 text-xs text-ink-muted">обязательно</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {groups.some(([st]) => st === "missing") && (
        <p className="flex gap-2 text-xs text-ink-muted">
          <GraduationCap className="size-4 shrink-0" /> Недостающее не вписывается в резюме — его можно отработать в тренажёре.
        </p>
      )}
    </div>
  );
}
