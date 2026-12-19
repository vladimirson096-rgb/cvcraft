"use client";

import * as React from "react";
import QRCode from "qrcode";
import { ExternalLink, GraduationCap, Loader2, Send } from "lucide-react";
import type { VacancyAnalysis } from "@/lib/schema/vacancy";
import { useEditor } from "@/lib/store/editor-store";
import { db } from "@/lib/db/local";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ui/feedback";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/overlays";
import { useVacancyDraft } from "./vacancy-state";

type Handoff = { code: string; webUrl: string; telegramUrl: string | null; expiresAt: string };

let healthCache: Promise<boolean> | null = null;
const trainerConfigured = () =>
  (healthCache ??= fetch("/api/health")
    .then((r) => r.json())
    .then((d) => Boolean(d.trainer?.configured))
    .catch(() => false));

/** «Потренироваться» — hand the vacancy gap to the Navyk trainer (TASKS 11.3–11.5). */
export function TrainerButton({ analysis, vacancyText }: { analysis: VacancyAnalysis; vacancyText: string }) {
  const [available, setAvailable] = React.useState<boolean | null>(null);
  const [open, setOpen] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [result, setResult] = React.useState<(Handoff & { qr: string }) | null>(null);

  React.useEffect(() => {
    let alive = true;
    void trainerConfigured().then((v) => alive && setAvailable(v));
    return () => {
      alive = false;
    };
  }, []);

  const missing = analysis.requirements.filter((r) => r.status === "missing").map((r) => r.text);
  const gaps = missing.length ? missing : analysis.requirements.filter((r) => r.status === "partial").map((r) => r.text);
  if (analysis.score >= 100 || gaps.length === 0) return null;
  if (available === false)
    return (
      <p className="text-xs text-ink-muted">
        Тренажёр Navyk не подключён на этом сервере — кнопка появится, когда администратор задаст ключ.
      </p>
    );

  const payload = {
    position: analysis.title || useEditor.getState().resume!.personal.title || "Должность",
    matchPercent: analysis.score,
    missingSkills: gaps.slice(0, 20),
    vacancyText: vacancyText.slice(0, 8000),
    locale: useEditor.getState().resume!.locale,
  };

  const send = async () => {
    setSending(true);
    try {
      const res = await fetch("/api/trainer/handoff", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      const qr = await QRCode.toDataURL(data.telegramUrl ?? data.webUrl, { margin: 1, width: 200 });
      setResult({ ...data, qr });
      const id = useVacancyDraft.getState().vacancyId;
      if (id) await db.vacancies.update(id, { trainerUrl: data.webUrl });
    } catch (e) {
      toast({ title: "Не удалось открыть тренажёр", description: (e as Error).message || "Повторите позже.", tone: "danger" });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setResult(null);
      }}
    >
      <Button onClick={() => setOpen(true)} disabled={available === null} data-testid="trainer-open">
        <GraduationCap /> Потренироваться в Navyk
      </Button>
      <DialogContent
        title={result ? "Тренировка готова" : "Передать вакансию в тренажёр"}
        description={
          result ? "Откройте по ссылке или отсканируйте код телефоном." : "Navyk подготовит собеседование по недостающим навыкам."
        }
      >
        {!result ? (
          <>
            <div className="flex flex-col gap-2 rounded-panel bg-desk p-3 text-sm" data-testid="trainer-consent">
              <p className="font-medium">Что будет отправлено:</p>
              <ul className="flex flex-col gap-1 text-ink-soft">
                <li>Должность: {payload.position}</li>
                <li>Совпадение: {payload.matchPercent}%</li>
                <li>Навыки для тренировки: {payload.missingSkills.join(", ")}</li>
                <li>Текст вакансии ({payload.vacancyText.length} знаков)</li>
              </ul>
              <p className="text-xs text-ink-muted">Имя, контакты и текст резюме не передаются.</p>
            </div>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Отмена
              </Button>
              <Button onClick={send} disabled={sending} data-testid="trainer-send">
                {sending ? <Loader2 className="animate-spin" /> : <Send />} Отправить и получить ссылку
              </Button>
            </DialogFooter>
          </>
        ) : (
          <div className="flex flex-col items-center gap-4" data-testid="trainer-result">
            {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
            <img src={result.qr} alt="QR-код ссылки на тренировку" width={180} height={180} className="rounded-control" />
            <div className="flex w-full flex-col gap-2">
              <a href={result.webUrl} target="_blank" rel="noreferrer" className={buttonVariants()} data-testid="trainer-web">
                <ExternalLink /> Открыть в браузере
              </a>
              {result.telegramUrl && (
                <a
                  href={result.telegramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({ variant: "secondary" })}
                  data-testid="trainer-telegram"
                >
                  <Send /> Открыть в Telegram
                </a>
              )}
            </div>
            <p className="text-xs text-ink-muted">
              Ссылка действует до {new Date(result.expiresAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
