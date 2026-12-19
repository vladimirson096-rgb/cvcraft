"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import * as MenuPrimitive from "@radix-ui/react-dropdown-menu";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const floating = "z-50 rounded-panel border border-line bg-paper text-ink shadow-float data-[state=open]:animate-[pop-in_140ms_ease-out]";

/* ------------------------------- Dialog ---------------------------------- */
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  title,
  description,
  children,
  className,
  wide,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
  wide?: boolean;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-desk-deep/70 backdrop-blur-[2px] data-[state=open]:animate-[fade-in_140ms_ease-out]" />
      <DialogPrimitive.Content
        className={cn(
          floating,
          "fixed top-1/2 left-1/2 flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto p-6 focus:outline-none",
          wide ? "max-w-3xl" : "max-w-md",
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <DialogPrimitive.Title className="text-xl font-semibold">{title}</DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description className="text-sm text-ink-muted">{description}</DialogPrimitive.Description>
            ) : (
              <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close
            aria-label="Закрыть"
            className="-mt-1 -mr-2 grid size-8 place-items-center rounded-control text-ink-muted hover:bg-desk-deep hover:text-ink"
          >
            <X className="size-4" />
          </DialogPrimitive.Close>
        </div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogFooter({ children }: { children: React.ReactNode }) {
  return <div className="mt-2 flex flex-wrap justify-end gap-2">{children}</div>;
}

/* ------------------------------- Popover --------------------------------- */
export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;

export function PopoverContent({
  className,
  align = "start",
  sideOffset = 6,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content align={align} sideOffset={sideOffset} className={cn(floating, "w-72 p-4", className)} {...props} />
    </PopoverPrimitive.Portal>
  );
}

/* ------------------------------- Tooltip --------------------------------- */
export const TooltipProvider = TooltipPrimitive.Provider;

export function Tooltip({ content, children }: { content: React.ReactNode; children: React.ReactNode }) {
  return (
    <TooltipPrimitive.Root delayDuration={350}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          sideOffset={6}
          className="z-50 max-w-60 rounded-[6px] bg-ink px-2.5 py-1.5 text-xs text-desk shadow-float"
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

/* ----------------------------- Dropdown menu ----------------------------- */
export const Menu = MenuPrimitive.Root;
export const MenuTrigger = MenuPrimitive.Trigger;
export const MenuRadioGroup = MenuPrimitive.RadioGroup;

export function MenuContent({ className, align = "end", ...props }: React.ComponentProps<typeof MenuPrimitive.Content>) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Content align={align} sideOffset={6} className={cn(floating, "min-w-52 p-1", className)} {...props} />
    </MenuPrimitive.Portal>
  );
}

const item =
  "flex cursor-default items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-sm outline-none select-none data-[disabled]:opacity-45 data-[highlighted]:bg-desk [&_svg]:size-4 [&_svg]:text-ink-muted";

export function MenuItem({ className, danger, ...props }: React.ComponentProps<typeof MenuPrimitive.Item> & { danger?: boolean }) {
  return <MenuPrimitive.Item className={cn(item, danger && "text-danger [&_svg]:text-danger", className)} {...props} />;
}

export function MenuRadioItem({
  className,
  children,
  description,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.RadioItem> & { description?: string }) {
  return (
    <MenuPrimitive.RadioItem className={cn(item, "items-start pl-8 relative", className)} {...props}>
      <span className="absolute top-2.5 left-2.5 grid size-4 place-items-center rounded-full border border-line-strong">
        <MenuPrimitive.ItemIndicator className="size-2 rounded-full bg-pen" />
      </span>
      <span className="flex flex-col">
        <span>{children}</span>
        {description && <span className="text-xs text-ink-muted">{description}</span>}
      </span>
    </MenuPrimitive.RadioItem>
  );
}

export function MenuLabel({ className, ...props }: React.ComponentProps<typeof MenuPrimitive.Label>) {
  return <MenuPrimitive.Label className={cn("px-2.5 pt-2 pb-1 text-xs text-ink-muted", className)} {...props} />;
}

export function MenuSeparator() {
  return <MenuPrimitive.Separator className="my-1 h-px bg-line" />;
}
