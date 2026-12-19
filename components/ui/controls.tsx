"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import * as SliderPrimitive from "@radix-ui/react-slider";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/* --------------------------------- Tabs ---------------------------------- */
export const Tabs = TabsPrimitive.Root;
export const TabsContent = TabsPrimitive.Content;

export function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List className={cn("inline-flex gap-1 rounded-control bg-desk-deep p-1", className)} {...props} />;
}

export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "inline-flex h-8 items-center gap-2 rounded-[6px] px-3 text-sm font-medium text-ink-soft transition-colors hover:text-ink data-[state=active]:bg-paper data-[state=active]:text-ink data-[state=active]:shadow-[0_1px_2px_rgb(24_32_43/0.12)] [&_svg]:size-4",
        className,
      )}
      {...props}
    />
  );
}

/* -------------------------------- Slider --------------------------------- */
export function Slider({
  label,
  unit,
  format,
  className,
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root> & { label: string; unit?: string; format?: (v: number) => string }) {
  const value = props.value?.[0] ?? props.defaultValue?.[0] ?? 0;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-ink-soft">{label}</span>
        <span className="tabular-nums text-ink-muted">
          {format ? format(value) : value}
          {unit ? ` ${unit}` : ""}
        </span>
      </div>
      <SliderPrimitive.Root className="relative flex h-5 touch-none items-center select-none" {...props}>
        <SliderPrimitive.Track className="relative h-1 grow rounded-full bg-line">
          <SliderPrimitive.Range className="absolute h-full rounded-full bg-pen" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          aria-label={label}
          className="block size-4 rounded-full border-2 border-pen bg-paper shadow-sm transition-transform hover:scale-110"
        />
      </SliderPrimitive.Root>
    </div>
  );
}

/* -------------------------------- Switch --------------------------------- */
export function Switch({ label, className, id, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root> & { label: string }) {
  const autoId = React.useId();
  const switchId = id ?? autoId;
  return (
    <div className={cn("flex items-center justify-between gap-4", className)}>
      <label htmlFor={switchId} className="text-sm text-ink-soft">
        {label}
      </label>
      <SwitchPrimitive.Root
        id={switchId}
        className="relative h-5 w-9 shrink-0 rounded-full bg-line-strong transition-colors data-[state=checked]:bg-pen"
        {...props}
      >
        <SwitchPrimitive.Thumb className="block size-4 translate-x-0.5 rounded-full bg-paper shadow-sm transition-transform data-[state=checked]:translate-x-[18px]" />
      </SwitchPrimitive.Root>
    </div>
  );
}

/* -------------------------------- Select --------------------------------- */
export function Select({
  options,
  placeholder,
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Root> & {
  options: { value: string; label: string; style?: React.CSSProperties }[];
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
  id?: string;
}) {
  const { "aria-label": ariaLabel, id, ...root } = props;
  return (
    <SelectPrimitive.Root {...root}>
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-control border border-line-strong bg-paper px-3 text-left text-ink hover:border-ink-faint focus-visible:border-pen focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-pen/20 data-[placeholder]:text-ink-faint",
          className,
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon>
          <ChevronDown className="size-4 text-ink-muted" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="z-50 max-h-72 min-w-(--radix-select-trigger-width) overflow-hidden rounded-panel border border-line bg-paper shadow-float"
        >
          <SelectPrimitive.Viewport className="p-1">
            {options.map((o) => (
              <SelectPrimitive.Item
                key={o.value}
                value={o.value}
                className="relative flex cursor-default items-center rounded-[6px] py-2 pr-2.5 pl-8 text-sm outline-none select-none data-[highlighted]:bg-desk"
              >
                <SelectPrimitive.ItemIndicator className="absolute left-2.5">
                  <Check className="size-4 text-pen" />
                </SelectPrimitive.ItemIndicator>
                <SelectPrimitive.ItemText>
                  <span style={o.style}>{o.label}</span>
                </SelectPrimitive.ItemText>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
