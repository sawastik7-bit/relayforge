import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
  unavailable,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "ok" | "warn" | "danger" | "brand";
  unavailable?: string;
  className?: string;
}) {
  const toneText = {
    default: "text-ink",
    ok: "text-ok",
    warn: "text-warn",
    danger: "text-danger",
    brand: "text-brand-ink",
  }[tone];

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-[14px] border border-line bg-surface/90 p-4 transition-colors hover:border-line-strong",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11.5px] font-medium text-ink-3">{label}</p>
        {icon && (
          <span className="flex h-6 w-6 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-3">
            {icon}
          </span>
        )}
      </div>

      {unavailable ? (
        <div className="mt-3">
          <p className="text-[13px] font-medium text-ink-3">Unavailable</p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-3/80">{unavailable}</p>
        </div>
      ) : (
        <p
          className={cn(
            "mt-2.5 font-mono text-[22px] font-medium leading-none tracking-[-0.02em] tabular-nums",
            toneText,
          )}
        >
          {value}
        </p>
      )}

      {hint && !unavailable && (
        <p className="mt-2 text-[11px] leading-relaxed text-ink-3">{hint}</p>
      )}
    </div>
  );
}

export function MetricRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line/60 py-2 last:border-0">
      <span className="text-[12px] text-ink-3">{label}</span>
      <span className="font-mono text-[12.5px] tabular-nums text-ink-2">{value}</span>
    </div>
  );
}
