"use client";

import * as React from "react";
import { create } from "zustand";
import { AlertTriangle, Check, Loader2, Sparkles } from "lucide-react";
import type { Resume } from "@/lib/schema/resume";
import type { FieldChange } from "@/lib/ai/guard";
import { postAI, AIRequestError } from "@/lib/ai/client";
import { useEditor } from "@/lib/store/editor-store";
import { addSnapshot, saveAsNewVersion } from "@/lib/db/local";
import { setAt } from "@/lib/path";
import { Button } from "@/components/ui/button";
import { Badge, toast } from "@/components/ui/feedback";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/overlays";
import { cn } from "@/lib/utils";

// AI suggestions are never applied silently: they arrive here as a before/after review (SPEC §5.4, TASKS 9.2–9.3).

type Target = { kind: "current" } | { kind: "new-version"; name: string; patch?: Partial<Resume> };
type Review = { title: string; changes: FieldChange[]; provider?: string; fallback?: boolean; target: Target; sectionOrder?: string[] };

type AIState = { busy: string | null; review: Review | null };
export const useAI = create<AIState>(() => ({ busy: null, review: null }));

const PROVIDER = { gemini: "Gemini", groq: "Groq" } as Record<string, string>;

export function resumeInput(r: Resume) {
  return { personal: r.personal, summary: r.summary, sections: r.sections, locale: r.locale };
}

/** Run an AI request that returns changes and open the review. */
export async function requestChanges(
  label: string,
  path: `/api/ai/${string}`,
  body: Record<string, unknown>,
  opts: { title: string; target?: Target } = { title: "" },
) {
  if (useAI.getState().busy) return;
  useAI.setState({ busy: label });
  try {
    const res = await postAI<{ changes: FieldChange[]; provider: string; fallback?: boolean; sectionOrder?: string[] }>(path, body);
    if (!res.changes.length && !res.sectionOrder) {
      toast({ title: "Правок нет", description: "AI не нашёл, что можно улучшить, не выдумывая фактов." });
      return;
    }
    useAI.setState({
      review: {
        title: opts.title,
        changes: res.changes,
        provider: res.provider,
        fallback: res.fallback,
        target: opts.target ?? { kind: "current" },
        sectionOrder: res.sectionOrder,
      },
    });
  } catch (e) {
    const msg = e instanceof AIRequestError ? e.message : "Не удалось выполнить запрос.";
    toast({
      title: "AI не ответил",
      description: msg,
      tone: "danger",
      action: { label: "Повторить", onClick: () => requestChanges(label, path, body, opts) },
    });
  } finally {
    useAI.setState({ busy: null });
  }
}

export function AIReviewDialog() {
  const review = useAI((s) => s.review);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [lastReview, setLastReview] = React.useState<Review | null>(null);
  if (review !== lastReview) {
    setLastReview(review);
    // new facts and stock phrases need a human look: they start unchecked
    setSelected(new Set(review?.changes.filter((c) => !c.flagged && !c.styleNotes?.length).map((c) => c.path) ?? []));
  }
  if (!review) return null;
  const close = () => useAI.setState({ review: null });
  const toggle = (p: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(p)) n.delete(p);
      else n.add(p);
      return n;
    });

  const apply = async () => {
    const resume = useEditor.getState().resume!;
    const picked = review.changes.filter((c) => selected.has(c.path));
    const applyTo = (d: Resume) => {
      for (const c of picked) setAt(d, c.path, c.after);
      if (review.sectionOrder) d.sections.sort((a, b) => review.sectionOrder!.indexOf(a.id) - review.sectionOrder!.indexOf(b.id));
    };
    if (review.target.kind === "current") {
      await addSnapshot(resume, "ai-apply", `Перед правкой AI: ${review.title}`);
      useEditor.getState().update((d) => applyTo(d as Resume));
      toast({ title: `Применено правок: ${picked.length}`, description: "Отменить можно кнопкой «Отменить» или из истории изменений." });
    } else {
      const copy = structuredClone({ ...resume, ...review.target.patch }) as Resume;
      applyTo(copy);
      await saveAsNewVersion(copy, review.target.name);
      toast({ title: `Создана версия «${review.target.name}»`, description: "Исходная версия не изменилась." });
    }
    close();
  };

  const flagged = review.changes.filter((c) => c.flagged).length;
  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent title={review.title} description="Отметьте правки, которые хотите применить. Остальные не изменятся." wide>
        <div className="flex flex-wrap items-center gap-2">
          {review.provider && (
            <Badge tone="pen" data-testid="ai-provider">
              <Sparkles /> {PROVIDER[review.provider] ?? review.provider}
              {review.fallback ? " (основной провайдер не ответил)" : ""}
            </Badge>
          )}
          {flagged > 0 && (
            <Badge tone="danger">
              <AlertTriangle /> {flagged} с новыми фактами — проверьте
            </Badge>
          )}
          <span className="ml-auto flex gap-1">
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set(review.changes.map((c) => c.path)))}>
              Отметить все
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              Снять все
            </Button>
          </span>
        </div>
        {review.sectionOrder && (
          <p className="text-sm text-ink-soft">Также предложен новый порядок разделов — применится вместе с отмеченными правками.</p>
        )}
        <ul className="flex max-h-[55vh] flex-col gap-2 overflow-y-auto pr-1" data-testid="ai-changes">
          {review.changes.map((c) => {
            const on = selected.has(c.path);
            return (
              <li key={c.path}>
                <label
                  className={cn(
                    "grid cursor-pointer gap-3 rounded-panel border p-3 sm:grid-cols-[auto_1fr_1fr]",
                    c.flagged ? "border-danger/50" : "border-line",
                    on ? "bg-paper" : "bg-paper-sunk",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggle(c.path)}
                    className="mt-1 size-4 accent-[var(--pen)]"
                    data-testid="ai-change-check"
                  />
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-ink-muted">Было</span>
                    <p className="text-sm whitespace-pre-line text-ink-soft">{c.before}</p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className={cn("text-xs font-medium", c.flagged ? "text-danger" : "text-match-ink")}>
                      {c.flagged ? "Новые факты — проверьте" : "Стало"}
                    </span>
                    <p className="text-sm whitespace-pre-line">{c.after}</p>
                    {c.flagged && c.newEntities && <p className="text-xs text-danger">Нет в ваших данных: {c.newEntities.join(", ")}</p>}
                    {c.styleNotes && <p className="text-xs text-warning">Звучит шаблонно: {c.styleNotes.join(", ")}</p>}
                    {c.reason && <p className="text-xs text-ink-muted">{c.reason}</p>}
                  </div>
                </label>
              </li>
            );
          })}
        </ul>
        <DialogFooter>
          <Button variant="secondary" onClick={close}>
            Отклонить все
          </Button>
          <Button onClick={apply} disabled={selected.size === 0 && !review.sectionOrder} data-testid="ai-apply">
            <Check /> {review.target.kind === "current" ? `Применить (${selected.size})` : `Создать версию (${selected.size})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AIBusy() {
  const busy = useAI((s) => s.busy);
  if (!busy) return null;
  return (
    <div
      className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-line bg-paper px-4 py-2 text-sm shadow-float"
      role="status"
      data-testid="ai-busy"
    >
      <Loader2 className="size-4 animate-spin text-pen" /> {busy}…
    </div>
  );
}
