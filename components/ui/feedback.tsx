"use client";

import * as React from "react";
import * as ToastPrimitive from "@radix-ui/react-toast";
import { X } from "lucide-react";
import { create } from "zustand";
import { cn } from "@/lib/utils";

/* --------------------------------- Badge --------------------------------- */
const badgeTones = {
  neutral: "bg-desk-deep text-ink-soft",
  pen: "bg-pen-soft text-pen",
  match: "bg-match text-match-ink",
  marker: "bg-marker-soft text-ink",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
} as const;

export function Badge({
  tone = "neutral",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof badgeTones }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-medium [&_svg]:size-3.5",
        badgeTones[tone],
        className,
      )}
      {...props}
    />
  );
}

/* -------------------------------- Skeleton ------------------------------- */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-control bg-desk-deep", className)} />;
}

/* --------------------------------- Toast --------------------------------- */
type ToastItem = {
  id: number;
  title: string;
  description?: string;
  tone?: "neutral" | "danger";
  action?: { label: string; onClick: () => void };
};

type ToastStore = { items: ToastItem[]; push: (t: Omit<ToastItem, "id">) => void; remove: (id: number) => void };

let nextId = 1;
export const useToasts = create<ToastStore>((set) => ({
  items: [],
  push: (t) => set((s) => ({ items: [...s.items, { ...t, id: nextId++ }] })),
  remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
}));

/** Show a toast from anywhere: toast({ title: "Сохранено" }) */
export const toast = (t: Omit<ToastItem, "id">) => useToasts.getState().push(t);

export function Toaster() {
  const { items, remove } = useToasts();
  return (
    <ToastPrimitive.Provider swipeDirection="right" duration={5000}>
      {items.map((t) => (
        <ToastPrimitive.Root
          key={t.id}
          onOpenChange={(open) => !open && remove(t.id)}
          className={cn(
            "flex items-start gap-3 rounded-panel border bg-paper p-4 shadow-float data-[state=open]:animate-[slide-in_180ms_ease-out] data-[swipe=end]:animate-[fade-out_120ms_ease-in]",
            t.tone === "danger" ? "border-danger/40" : "border-line",
          )}
        >
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <ToastPrimitive.Title className={cn("text-sm font-semibold", t.tone === "danger" && "text-danger")}>
              {t.title}
            </ToastPrimitive.Title>
            {t.description && <ToastPrimitive.Description className="text-sm text-ink-muted">{t.description}</ToastPrimitive.Description>}
          </div>
          {t.action && (
            <ToastPrimitive.Action altText={t.action.label} asChild>
              <button onClick={t.action.onClick} className="text-sm font-medium text-pen hover:underline">
                {t.action.label}
              </button>
            </ToastPrimitive.Action>
          )}
          <ToastPrimitive.Close aria-label="Закрыть" className="text-ink-faint hover:text-ink">
            <X className="size-4" />
          </ToastPrimitive.Close>
        </ToastPrimitive.Root>
      ))}
      <ToastPrimitive.Viewport className="fixed right-0 bottom-0 z-[60] flex w-full max-w-sm flex-col gap-2 p-4 outline-none" />
    </ToastPrimitive.Provider>
  );
}
