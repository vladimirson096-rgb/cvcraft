"use client";

import * as React from "react";
import { Input } from "@/components/ui/field";

/** Text input that commits on Enter/blur and cancels on Escape (null = cancelled or empty). */
export function InlineRename({
  initial,
  onDone,
  className,
}: {
  initial: string;
  onDone: (name: string | null) => void;
  className?: string;
}) {
  const [value, setValue] = React.useState(initial);
  const ref = React.useRef<HTMLInputElement>(null);
  const done = React.useRef(false);
  React.useEffect(() => {
    // focus after the menu has returned focus to its trigger
    const t = setTimeout(() => ref.current?.select(), 30);
    return () => clearTimeout(t);
  }, []);
  const finish = (v: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(v === null || !v.trim() ? null : v.trim());
  };
  return (
    <Input
      ref={ref}
      value={value}
      aria-label="Название проекта"
      maxLength={120}
      className={className ?? "h-8 px-2 text-base"}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => finish(value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish(value);
        if (e.key === "Escape") finish(null);
      }}
      data-testid="rename-input"
    />
  );
}
