import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toErrorMessage } from "@/api/client";
import { listProjects } from "@/api/projects";
import { useAuth } from "./AuthContext";
import type { Project } from "@/types/api";

interface ProjectsContextValue {
  projects: Project[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  /** Insert/replace a project locally after create/update/delete. */
  upsert: (project: Project) => void;
  remove: (projectId: string) => void;
}

const ProjectsContext = createContext<ProjectsContextValue | null>(null);

/**
 * Projects are needed by the sidebar switcher, the dashboard and every project
 * page, so they are loaded once per authenticated session and updated locally
 * after mutations rather than refetched by each consumer.
 */
export function ProjectsProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await listProjects();
      setProjects(next);
    } catch (loadError) {
      setError(toErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") {
      void refresh();
    } else if (status === "anonymous") {
      setProjects([]);
      setError(null);
    }
  }, [status, refresh]);

  const upsert = useCallback((project: Project) => {
    setProjects((current) => {
      const index = current.findIndex((item) => item.id === project.id);
      if (index === -1) return [project, ...current];
      const next = [...current];
      next[index] = project;
      return next;
    });
  }, []);

  const remove = useCallback((projectId: string) => {
    setProjects((current) => current.filter((item) => item.id !== projectId));
  }, []);

  const value = useMemo<ProjectsContextValue>(
    () => ({ projects, loading, error, refresh, upsert, remove }),
    [projects, loading, error, refresh, upsert, remove],
  );

  return <ProjectsContext.Provider value={value}>{children}</ProjectsContext.Provider>;
}

export function useProjects(): ProjectsContextValue {
  const context = useContext(ProjectsContext);
  if (!context) throw new Error("useProjects must be used inside <ProjectsProvider>");
  return context;
}
