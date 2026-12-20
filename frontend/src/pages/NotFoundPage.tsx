import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function NotFoundPage() {
  return (
    <div className="flex min-h-full items-center justify-center px-6 py-16">
      <div className="max-w-sm text-center">
        <div className="mx-auto mb-5 flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface-2 text-ink-3">
          <Compass className="h-5 w-5" />
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-3">404</p>
        <h1 className="mt-2 text-[19px] font-semibold tracking-[-0.02em] text-ink">
          Page not found
        </h1>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-3">
          That route does not exist in the console. It may have been renamed, or the link is stale.
        </p>
        <Link to="/" className="mt-6 inline-block">
          <Button variant="primary">Back to overview</Button>
        </Link>
      </div>
    </div>
  );
}
