import type { ReactNode } from "react";
import { cn } from "@/utils/cn";
import type { DeliveryStatus } from "@/types/api";

type Tone = "neutral" | "brand" | "ok" | "warn" | "danger" | "info";

const tones: Record<Tone, string> = {
  neutral: "border-line bg-surface-2 text-ink-2",
  brand: "border-brand/30 bg-brand/12 text-brand-ink",
  ok: "border-ok/25 bg-ok/10 text-ok",
  warn: "border-warn/25 bg-warn/10 text-warn",
  danger: "border-danger/25 bg-danger/10 text-danger",
  info: "border-info/25 bg-info/10 text-info",
};

const dotTones: Record<Tone, string> = {
  neutral: "bg-ink-3",
  brand: "bg-brand",
  ok: "bg-ok",
  warn: "bg-warn",
  danger: "bg-danger",
  info: "bg-info",
};

export function Badge({
  tone = "neutral",
  children,
  className,
  mono,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  mono?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-4 tracking-[0.01em]",
        tones[tone],
        mono && "font-mono text-[10.5px]",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusPill({
  tone = "neutral",
  label,
  pulse,
}: {
  tone?: Tone;
  label: string;
  pulse?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[11px] font-medium capitalize",
        tones[tone],
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          dotTones[tone],
          pulse && "animate-pulse",
        )}
        aria-hidden
      />
      {label}
    </span>
  );
}

const deliveryTone: Record<DeliveryStatus, Tone> = {
  success: "ok",
  pending: "warn",
  processing: "info",
  failed: "danger",
};

export function DeliveryStatusPill({ status }: { status: DeliveryStatus }) {
  return (
    <StatusPill
      tone={deliveryTone[status]}
      label={status}
      pulse={status === "pending" || status === "processing"}
    />
  );
}

/** Active/inactive indicator used for endpoints and keys. */
export function ActivePill({ active }: { active: boolean }) {
  return (
    <StatusPill tone={active ? "ok" : "neutral"} label={active ? "active" : "inactive"} />
  );
}
