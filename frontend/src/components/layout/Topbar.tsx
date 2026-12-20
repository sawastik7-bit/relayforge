import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronDown, LogOut, Menu, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useProjects } from "@/context/ProjectsContext";
import { cn } from "@/utils/cn";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function ProjectSwitcher() {
  const { projects } = useProjects();
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  if (projects.length === 0) return null;

  return (
    <div className="relative hidden sm:block">
      <label htmlFor="project-switcher" className="sr-only">
        Switch project
      </label>
      <select
        id="project-switcher"
        value={projectId ?? ""}
        onChange={(event) => {
          if (event.target.value) navigate(`/projects/${event.target.value}`);
        }}
        className={cn(
          "h-8 max-w-[220px] cursor-pointer appearance-none truncate rounded-lg border border-line bg-surface-2 pl-2.5 pr-7",
          "text-[12px] text-ink-2 transition-colors hover:border-line-strong hover:text-ink",
          "focus:border-brand/60 focus:outline-none",
        )}
      >
        <option value="">Jump to project…</option>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3"
        aria-hidden
      />
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-lg border border-transparent px-1.5 py-1 transition-colors hover:border-line hover:bg-surface-2"
      >
        <span className="flex h-6.5 w-6.5 items-center justify-center rounded-md border border-brand/25 bg-brand/15 font-mono text-[10.5px] font-semibold text-brand-ink">
          {initials(user.name)}
        </span>
        <span className="hidden max-w-[130px] truncate text-[12px] text-ink-2 sm:block">
          {user.name}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-ink-3" aria-hidden />
      </button>

      {open && (
        <div
          role="menu"
          className="animate-fade-up absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-surface-2 shadow-2xl"
        >
          <div className="border-b border-line px-3.5 py-3">
            <p className="truncate text-[12.5px] font-medium text-ink">{user.name}</p>
            <p className="mt-0.5 truncate text-[11.5px] text-ink-3">{user.email}</p>
          </div>
          <div className="flex items-center gap-1.5 px-3.5 py-2 text-[11px] text-ink-3">
            <ShieldCheck className="h-3.5 w-3.5 text-ok/80" />
            JWT session · expires after 24h
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              logout();
            }}
            className="flex w-full items-center gap-2 border-t border-line px-3.5 py-2.5 text-left text-[12px] text-ink-2 transition-colors hover:bg-white/5 hover:text-ink"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function Topbar({ onOpenNav }: { onOpenNav: () => void }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-canvas/80 px-4 backdrop-blur-md sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenNav}
          className="rounded-lg border border-line p-1.5 text-ink-2 transition-colors hover:bg-surface-2 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>
        <ProjectSwitcher />
      </div>

      <div className="flex items-center gap-2">
        <UserMenu />
      </div>
    </header>
  );
}
