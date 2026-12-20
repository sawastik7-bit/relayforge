import { Check, Copy } from "lucide-react";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { cn } from "@/utils/cn";
import { IconButton } from "./Button";

export function CopyButton({
  value,
  label = "Copy",
  className,
  size = "sm",
}: {
  value: string;
  label?: string;
  className?: string;
  size?: "sm" | "icon";
}) {
  const { copy, copied, failed } = useCopyToClipboard();

  if (size === "icon") {
    return (
      <IconButton
        label={copied ? "Copied" : failed ? "Copy failed" : label}
        onClick={() => void copy(value)}
        className={cn(copied && "text-ok", className)}
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </IconButton>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void copy(value)}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] text-ink-3 transition-colors",
        "hover:bg-white/5 hover:text-ink-2",
        copied && "text-ok hover:text-ok",
        failed && "text-danger hover:text-danger",
        className,
      )}
      aria-label={label}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied" : failed ? "Failed" : label}
    </button>
  );
}

/** Read-only monospace value with a copy affordance, used for ids and keys. */
export function CopyableValue({
  value,
  display,
  muted,
  className,
}: {
  value: string;
  display?: string;
  muted?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <code
        className={cn(
          "truncate font-mono text-[12px]",
          muted ? "text-ink-3" : "text-ink-2",
        )}
        title={value}
      >
        {display ?? value}
      </code>
      <CopyButton value={value} size="icon" className="shrink-0" />
    </span>
  );
}
