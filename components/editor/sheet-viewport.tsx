"use client";

import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { A4_PX } from "@/components/resume/mini-sheet";
import { IconButton } from "@/components/ui/button";
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "@/components/ui/overlays";
import { cn } from "@/lib/utils";

export type Zoom = "fit" | number;
const STEPS = [0.5, 0.75, 1, 1.25, 1.5];
const PAD = 32; // horizontal breathing room around the sheet, px

/** Width of an element, tracked with ResizeObserver (0 until measured). */
function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [w, setW] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/**
 * Scrollable desk with A4 pages. Each page is rendered at true size (794×1123 px)
 * and scaled, so templates can be authored in mm/pt and look identical in print.
 */
export function SheetViewport({ pages, className }: { pages: React.ReactNode[]; className?: string }) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const width = useWidth(scrollRef);
  const [zoom, setZoom] = React.useState<Zoom>("fit");
  const [current, setCurrent] = React.useState(1);

  const fit = width ? Math.min(1.5, Math.max(0.3, (width - PAD * 2) / A4_PX.width)) : 0;
  const scale = zoom === "fit" ? fit : zoom;
  const percent = Math.round(scale * 100);

  const stepZoom = (dir: 1 | -1) => {
    const cur = scale;
    const next = dir > 0 ? STEPS.find((s) => s > cur + 0.01) : [...STEPS].reverse().find((s) => s < cur - 0.01);
    if (next) setZoom(next);
  };

  // Ctrl/Cmd + wheel (and trackpad pinch) zooms the sheet instead of the page
  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const next = Math.min(1.5, Math.max(0.5, scale * (e.deltaY < 0 ? 1.1 : 0.9)));
      setZoom(Math.round(next * 100) / 100);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [scale]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el || !scale) return;
    const pageH = A4_PX.height * scale + 40;
    setCurrent(Math.min(pages.length, Math.floor((el.scrollTop + el.clientHeight / 3) / pageH) + 1));
  };

  return (
    <div className={cn("relative flex min-h-0 min-w-0 flex-1 flex-col", className)}>
      <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-auto" data-testid="sheet-scroll">
        <div className="flex min-w-fit flex-col items-center gap-10 px-8 pt-8 pb-24">
          {scale > 0 &&
            pages.map((page, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <div
                  className="relative shrink-0"
                  style={{ width: A4_PX.width * scale, height: A4_PX.height * scale }}
                  data-testid="sheet-page"
                  aria-label={`Страница ${i + 1} из ${pages.length}`}
                  role="group"
                >
                  <div className="absolute top-0 left-0 origin-top-left" style={{ width: A4_PX.width, transform: `scale(${scale})` }}>
                    {page}
                  </div>
                </div>
                <span className="text-xs text-ink-faint tabular-nums">
                  {i + 1} / {pages.length}
                </span>
              </div>
            ))}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
        <div
          className="pointer-events-auto flex items-center gap-0.5 rounded-full border border-line bg-paper p-1 shadow-float"
          role="toolbar"
          aria-label="Масштаб"
        >
          <IconButton label="Уменьшить" size="icon-sm" className="rounded-full" onClick={() => stepZoom(-1)} disabled={scale <= 0.5}>
            <Minus />
          </IconButton>
          <Menu>
            <MenuTrigger asChild>
              <button className="h-8 min-w-16 rounded-full px-2 text-sm font-medium tabular-nums hover:bg-desk" data-testid="zoom-value">
                {zoom === "fit" ? "По ширине" : `${percent}%`}
              </button>
            </MenuTrigger>
            <MenuContent align="center" side="top" className="min-w-40">
              <MenuRadioGroup value={zoom === "fit" ? "fit" : String(zoom)} onValueChange={(v) => setZoom(v === "fit" ? "fit" : Number(v))}>
                <MenuRadioItem value="fit" description={fit ? `${Math.round(fit * 100)}%` : undefined}>
                  По ширине
                </MenuRadioItem>
                {STEPS.map((s) => (
                  <MenuRadioItem key={s} value={String(s)}>
                    {Math.round(s * 100)}%
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </MenuContent>
          </Menu>
          <IconButton label="Увеличить" size="icon-sm" className="rounded-full" onClick={() => stepZoom(1)} disabled={scale >= 1.5}>
            <Plus />
          </IconButton>
          {pages.length > 1 && (
            <span className="border-l border-line px-3 text-xs text-ink-muted tabular-nums" aria-live="polite">
              Стр. {current} из {pages.length}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
