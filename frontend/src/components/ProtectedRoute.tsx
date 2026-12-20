import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

function FullPageLoader({ label }: { label: string }) {
  return (
    <div className="flex min-h-full items-center justify-center">
      <div className="flex items-center gap-2.5 text-[12.5px] text-ink-3">
        <Loader2 className="h-4 w-4 animate-spin" />
        {label}
      </div>
    </div>
  );
}

/** Blocks unauthenticated access and remembers where the user was going. */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") return <FullPageLoader label="Restoring session…" />;
  if (status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <>{children}</>;
}

/** Keeps signed-in users away from the auth screens. */
export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") return <FullPageLoader label="Checking session…" />;
  if (status === "authenticated") {
    const state = location.state as { from?: string } | null;
    return <Navigate to={state?.from ?? "/"} replace />;
  }
  return <>{children}</>;
}
