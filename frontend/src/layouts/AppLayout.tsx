import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { ProjectsProvider } from "@/context/ProjectsContext";
import { SessionActivityProvider } from "@/context/SessionActivityContext";

export function AppLayout() {
  const [navOpen, setNavOpen] = useState(false);
  const location = useLocation();

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!navOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNavOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [navOpen]);

  return (
    <ProjectsProvider>
      <SessionActivityProvider>
        <div className="relative z-1 flex min-h-full">
          {/* Desktop rail */}
          <aside className="fixed inset-y-0 left-0 hidden w-[236px] border-r border-line lg:block">
            <Sidebar />
          </aside>

          {/* Mobile drawer */}
          {navOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <div
                className="animate-fade-in absolute inset-0 bg-black/60"
                onClick={() => setNavOpen(false)}
                aria-hidden
              />
              <div className="animate-fade-in absolute inset-y-0 left-0 w-[264px] border-r border-line shadow-2xl">
                <Sidebar onClose={() => setNavOpen(false)} />
              </div>
            </div>
          )}

          <div className="flex min-w-0 flex-1 flex-col lg:pl-[236px]">
            <Topbar onOpenNav={() => setNavOpen(true)} />
            <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 sm:px-6 sm:py-7">
              <Outlet />
            </main>
            <footer className="border-t border-line px-4 py-4 text-[11px] text-ink-3 sm:px-6">
              RelayForge console · webhook delivery infrastructure
            </footer>
          </div>
        </div>
      </SessionActivityProvider>
    </ProjectsProvider>
  );
}
