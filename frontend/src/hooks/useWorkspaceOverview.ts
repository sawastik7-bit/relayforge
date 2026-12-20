import { useCallback, useEffect, useState } from "react";
import { toErrorMessage } from "@/api/client";
import { listEndpoints } from "@/api/endpoints";
import { useProjects } from "@/context/ProjectsContext";
import type { WebhookEndpoint } from "@/types/api";

export interface EndpointWithProject extends WebhookEndpoint {
  projectName: string;
}

export interface WorkspaceOverview {
  endpoints: EndpointWithProject[];
  endpointCount: number;
  activeCount: number;
  inactiveCount: number;
  loading: boolean;
  error: string | null;
  /** Projects whose endpoint list could not be read. */
  failedProjects: number;
  reload: () => void;
}

/**
 * The backend has no workspace-wide endpoint endpoint, so the console fans out
 * one GET /projects/:id/endpoints per project. Failures are counted per project
 * instead of failing the whole overview.
 */
export function useWorkspaceOverview(): WorkspaceOverview {
  const { projects, loading: projectsLoading, error: projectsError } = useProjects();
  const [endpoints, setEndpoints] = useState<EndpointWithProject[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedProjects, setFailedProjects] = useState(0);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  useEffect(() => {
    if (projects.length === 0) {
      setEndpoints([]);
      setFailedProjects(0);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    void (async () => {
      const results = await Promise.allSettled(
        projects.map(async (project) => {
          const list = await listEndpoints(project.id);
          return list.map<EndpointWithProject>((endpoint) => ({
            ...endpoint,
            projectName: project.name,
          }));
        }),
      );

      if (cancelled) return;

      const collected: EndpointWithProject[] = [];
      let failures = 0;
      let firstError: string | null = null;

      for (const result of results) {
        if (result.status === "fulfilled") {
          collected.push(...result.value);
        } else {
          failures += 1;
          firstError ??= toErrorMessage(result.reason);
        }
      }

      collected.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
      setEndpoints(collected);
      setFailedProjects(failures);
      setError(failures > 0 ? firstError : null);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [projects, reloadToken]);

  const activeCount = endpoints.filter((endpoint) => endpoint.is_active).length;

  return {
    endpoints,
    endpointCount: endpoints.length,
    activeCount,
    inactiveCount: endpoints.length - activeCount,
    loading: loading || projectsLoading,
    error: projectsError ?? error,
    failedProjects,
    reload,
  };
}
