import { NavLink } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Boxes,
  Send,
  Truck,
  X,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { API_BASE_URL } from "@/api/client";
import { useApiHealth } from "@/hooks/useApiHealth";
import { useProjects } from "@/context/ProjectsContext";

const navigation = [
  { to: "/", label: "Overview", icon: Activity, end: true },
  { to: "/projects", label: "Projects", icon: Boxes, end: false },
  { to: "/events", label: "Event tester", icon: Send, end: false },
  { to: "/deliveries", label: "Deliveries", icon: Truck, end: false },
  { to: "/metrics", label: "Metrics", icon: BarChart3, end: false },
];

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
      <rect width="32" height="32" rx="9" fill="#14161f" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="8.5" fill="none" stroke="#2b3141" />
      <path
        d="M9 20.5 15 11l3.4 5.6L21.5 12l1.9 8.5"
        fill="none"
        stroke="#8b7cff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9" cy="20.5" r="2.1" fill="#8b7cff" />
      <circle cx="23.4" cy="20.5" r="2.1" fill="#5c6cf5" />
    </svg>
  );
}

function HealthDot() {
  const { health } = useApiHealth();
  const tone =
    health === "online" ? "bg-ok" : health === "offline" ? "bg-danger" : "bg-ink-3";
  const label =
    health === "online" ? "API online" : health === "offline" ? "API unreachable" : "Checking API";

  return (
    <span className="inline-flex items-center gap-1.5" title={label}>
      <span className={cn("h-1.5 w-1.5 rounded-full", tone, health !== "online" && "animate-pulse")} />
      <span className="truncate text-[10.5px] text-ink-3">{label}</span>
    </span>
  );
}

export function Sidebar({ onClose }: { onClose?: () => void }) {
  const { projects } = useProjects();

  return (
    <div className="flex h-full flex-col bg-surface/95">
      <div className="flex h-14 items-center justify-between border-b border-line px-4">
        <NavLink to="/" className="flex items-center gap-2.5 rounded-md" onClick={onClose}>
          <BrandMark />
          <div className="leading-none">
            <p className="text-[13.5px] font-semibold tracking-[-0.015em] text-ink">RelayForge</p>
            <p className="mt-0.5 text-[10px] uppercase tracking-[0.11em] text-ink-3">
              Infrastructure
            </p>
          </div>
        </NavLink>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-ink-3 hover:bg-white/5 hover:text-ink lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Main">
        <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.11em] text-ink-3">
          Workspace
        </p>
        <ul className="space-y-0.5">
          {navigation.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] font-medium transition-colors",
                    isActive
                      ? "bg-white/[0.055] text-ink"
                      : "text-ink-3 hover:bg-white/[0.025] hover:text-ink-2",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-brand" />
                    )}
                    <item.icon
                      className={cn("h-4 w-4", isActive ? "text-brand-ink" : "text-ink-3")}
                    />
                    {item.label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>

        <p className="mt-5 px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.11em] text-ink-3">
          Recent projects
        </p>
        {projects.length === 0 ? (
          <p className="px-2 text-[11.5px] leading-relaxed text-ink-3/80">
            No projects yet.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {projects.slice(0, 6).map((project) => (
              <li key={project.id}>
                <NavLink
                  to={`/projects/${project.id}`}
                  onClick={onClose}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] transition-colors",
                      isActive
                        ? "bg-white/[0.045] text-ink"
                        : "text-ink-3 hover:bg-white/[0.025] hover:text-ink-2",
                    )
                  }
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full border border-line-strong bg-surface-3" />
                  <span className="truncate">{project.name}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        )}
      </nav>

      <div className="space-y-2 border-t border-line px-3 py-3">
        <HealthDot />
        <p className="truncate font-mono text-[10.5px] text-ink-3/80" title={API_BASE_URL}>
          {API_BASE_URL.replace(/^https?:\/\//, "")}
        </p>
      </div>
    </div>
  );
}
