import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/utils/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
type Size = "sm" | "md" | "lg" | "icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

const base =
  "relative inline-flex items-center justify-center gap-2 rounded-lg font-medium tracking-[-0.01em] " +
  "transition-[background-color,border-color,color,box-shadow,opacity] duration-150 " +
  "disabled:cursor-not-allowed disabled:opacity-50 select-none whitespace-nowrap";

const variants: Record<Variant, string> = {
  primary:
    "bg-brand text-white shadow-[0_1px_0_0_rgba(255,255,255,0.14)_inset,0_6px_18px_-8px_rgba(124,107,245,0.9)] " +
    "hover:bg-[#8b7bff] active:bg-[#6f5ee8]",
  secondary:
    "border border-line bg-surface-2 text-ink hover:border-line-strong hover:bg-surface-3 active:bg-surface-2",
  subtle:
    "bg-white/[0.04] text-ink-2 hover:bg-white/[0.07] hover:text-ink border border-transparent",
  ghost: "text-ink-2 hover:bg-white/[0.05] hover:text-ink",
  danger:
    "border border-danger/30 bg-danger/12 text-danger hover:bg-danger/18 hover:border-danger/45",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[12.5px]",
  md: "h-9.5 px-3.5 text-[13px]",
  lg: "h-11 px-5 text-sm",
  icon: "h-8.5 w-8.5 p-0",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading = false, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(base, variants[variant], sizes[size], className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

/** Icon-only button with an accessible name. */
export function IconButton({
  label,
  className,
  ...rest
}: ButtonProps & { label: string }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      className={className}
      {...rest}
    />
  );
}
