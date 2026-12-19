import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium transition-colors select-none disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-pen text-pen-ink hover:bg-pen-hover",
        secondary: "border border-line-strong bg-paper text-ink hover:border-ink-faint hover:bg-paper-sunk",
        ghost: "text-ink-soft hover:bg-desk-deep hover:text-ink",
        danger: "bg-danger text-white hover:brightness-95 dark:text-desk-deep",
        link: "h-auto px-0 text-pen underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3 text-sm",
        md: "h-10 px-4 text-base",
        lg: "h-12 px-6 text-lg",
        icon: "size-9",
        "icon-sm": "size-8 [&_svg]:size-[15px]",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, type = "button", ...props }, ref) => (
  <button ref={ref} type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
));
Button.displayName = "Button";

/** Icon-only button: requires an accessible label. */
export const IconButton = React.forwardRef<HTMLButtonElement, Omit<ButtonProps, "size"> & { label: string; size?: "icon" | "icon-sm" }>(
  ({ label, variant = "ghost", size = "icon", ...props }, ref) => (
    <Button ref={ref} variant={variant} size={size} aria-label={label} title={label} {...props} />
  ),
);
IconButton.displayName = "IconButton";
