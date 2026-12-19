"use client";

import * as React from "react";
import { useEditor } from "@/lib/store/editor-store";
import { getAt, setAt, fieldId } from "@/lib/path";
import { Field, Input, Textarea } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { AIMenu } from "../ai/ai-menus";

// Inputs bound to a resume path. Typing in one field is merged into one history step.

export function useBound<T = string>(path: string) {
  const value = useEditor((s) => getAt(s.resume, path)) as T | undefined;
  const update = useEditor((s) => s.update);
  const set = React.useCallback((v: T) => update((d) => setAt(d, path, v), { group: path }), [update, path]);
  return [value, set] as const;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[+()\d\s-]{7,}$/;
const URL_RE = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i;

export type Validate = "email" | "phone" | "url";
function check(kind: Validate | undefined, v: string) {
  if (!kind || !v.trim()) return undefined;
  if (kind === "email" && !EMAIL.test(v.trim())) return "Проверьте адрес: нужен вид name@mail.com";
  if (kind === "phone" && !PHONE.test(v.trim())) return "Укажите номер цифрами, например +998 90 123-45-67";
  if (kind === "url" && !URL_RE.test(v.trim())) return "Похоже, это не ссылка: например t.me/username";
  return undefined;
}

export function TextField({
  path,
  label,
  placeholder,
  hint,
  validate,
  type = "text",
  className,
  required,
  hideLabel,
}: {
  path: string;
  label: string;
  placeholder?: string;
  hint?: string;
  validate?: Validate;
  type?: string;
  className?: string;
  required?: boolean;
  hideLabel?: boolean;
}) {
  const [value, set] = useBound<string>(path);
  const [touched, setTouched] = React.useState(false);
  const error = touched ? (required && !value?.trim() ? "Это поле стоит заполнить" : check(validate, value ?? "")) : undefined;
  return (
    <Field id={fieldId(path)} label={label} hint={hint} error={error} className={className} hideLabel={hideLabel}>
      <Input
        type={type}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => set(e.target.value)}
        onBlur={() => setTouched(true)}
      />
    </Field>
  );
}

/** Small AI button in the top-right corner of a text field (TASKS 9.1). */
function WithAI({ path, label, on, children }: { path: string; label: string; on?: boolean; children: React.ReactNode }) {
  if (!on) return <>{children}</>;
  return (
    <div className="relative">
      {children}
      <span className="absolute -top-1.5 right-0">
        <AIMenu compact paths={[path]} scopeTitle={label} />
      </span>
    </div>
  );
}

export function AreaField({
  path,
  label,
  placeholder,
  hint,
  rows = 4,
  className,
  ai,
}: {
  path: string;
  label: string;
  placeholder?: string;
  hint?: string;
  rows?: number;
  className?: string;
  ai?: boolean;
}) {
  const [value, set] = useBound<string>(path);
  return (
    <WithAI path={path} label={label} on={ai && Boolean(value?.trim())}>
      <Field id={fieldId(path)} label={label} hint={hint} className={className}>
        <Textarea rows={rows} value={value ?? ""} placeholder={placeholder} onChange={(e) => set(e.target.value)} />
      </Field>
    </WithAI>
  );
}

/** A string[] edited as lines of a textarea (one item per line). */
export function LinesField({ path, label, placeholder, hint }: { path: string; label: string; placeholder?: string; hint?: string }) {
  const [value, set] = useBound<string[]>(path);
  return (
    <WithAI path={path} label={label} on={Boolean(value?.some((x) => x.trim()))}>
      <Field id={fieldId(path)} label={label} hint={hint ?? "Каждый пункт — с новой строки"}>
        <Textarea
          rows={Math.max(3, (value?.length ?? 0) + 1)}
          value={(value ?? []).join("\n")}
          placeholder={placeholder}
          onChange={(e) => set(e.target.value.split("\n"))}
        />
      </Field>
    </WithAI>
  );
}

/** Month picker (ГГГГ-ММ) with an optional «по настоящее время» switch. */
export function MonthField({ path, label, allowPresent }: { path: string; label: string; allowPresent?: boolean }) {
  const [value, set] = useBound<string | undefined>(path);
  const present = value === "present";
  const id = fieldId(path);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink-soft">
        {label}
      </label>
      <Input
        id={id}
        type="month"
        value={present ? "" : (value ?? "")}
        disabled={present}
        onChange={(e) => set(e.target.value || undefined)}
        className={cn(present && "opacity-50")}
      />
      {allowPresent && (
        <label className="flex items-center gap-2 text-xs text-ink-soft">
          <input
            type="checkbox"
            checked={present}
            onChange={(e) => set(e.target.checked ? "present" : undefined)}
            className="accent-[var(--pen)]"
          />
          По настоящее время
        </label>
      )}
    </div>
  );
}

export function SelectField({
  path,
  label,
  options,
  hideLabel,
}: {
  path: string;
  label: string;
  options: { value: string; label: string }[];
  hideLabel?: boolean;
}) {
  const [value, set] = useBound<string | number | undefined>(path);
  const id = fieldId(path);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={cn("text-sm font-medium text-ink-soft", hideLabel && "sr-only")}>
        {label}
      </label>
      <select
        id={id}
        value={value === undefined ? "" : String(value)}
        onChange={(e) => {
          const raw = e.target.value;
          set(raw === "" ? undefined : /^\d+$/.test(raw) ? Number(raw) : raw);
        }}
        className="h-10 rounded-control border border-line-strong bg-paper px-2 text-ink hover:border-ink-faint focus-visible:border-pen focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-pen/20"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
