import type { ReactNode } from "react";
import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";
import { cn } from "@/utils/cn";
import { Button } from "./Button";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-md", className)} aria-hidden />;
}

export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)} aria-hidden>
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton
          key={index}
          className={cn("h-2.5", index === lines - 1 ? "w-2/3" : "w-full")}
        />
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="divide-y divide-line/70" aria-hidden>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex items-center gap-4 px-4 py-3.5">
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <Skeleton
              key={columnIndex}
              className={cn("h-2.5", columnIndex === 0 ? "w-1/3" : "flex-1")}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonCards({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-hidden>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-[14px] border border-line bg-surface p-4">
          <Skeleton className="h-2.5 w-20" />
          <Skeleton className="mt-4 h-6 w-16" />
          <Skeleton className="mt-3 h-2 w-24" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-14 text-center",
        className,
      )}
    >
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface-2 text-ink-3">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="text-[13.5px] font-semibold text-ink">{title}</h3>
      {description && (
        <div className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-ink-3">
          {description}
        </div>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-danger/25 bg-danger/10 text-danger">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="text-[13.5px] font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-ink-3">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-5" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </Button>
      )}
    </div>
  );
}

/**
 * Used wherever the backend genuinely has no endpoint for a feature. It is
 * deliberately visually distinct from "empty" and "error" so nobody mistakes a
 * missing API for missing data.
 */
export function UnavailableState({
  title,
  description,
  requirement,
  action,
}: {
  title: string;
  description: ReactNode;
  requirement?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 px-4 py-5 sm:px-5">
      <div className="flex items-center gap-2">
        <span className="flex h-6 items-center rounded-md border border-warn/25 bg-warn/10 px-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-warn">
          Not available
        </span>
        <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
      </div>
      <div className="max-w-2xl text-[12.5px] leading-relaxed text-ink-2">{description}</div>
      {requirement && (
        <div className="w-full rounded-lg border border-line bg-[#0a0c11] px-3 py-2">
          <p className="text-[11px] uppercase tracking-[0.08em] text-ink-3">Backend required</p>
          <p className="mt-1 font-mono text-[11.5px] leading-relaxed text-ink-2">{requirement}</p>
        </div>
      )}
      {action}
    </div>
  );
}
