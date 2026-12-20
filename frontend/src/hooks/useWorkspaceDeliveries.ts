import { useCallback, useEffect, useState } from "react";
import { toErrorMessage } from "@/api/client";
import { listProjectDeliveries } from "@/api/deliveries";
import { useProjects } from "@/context/ProjectsContext";
import type { DeliveryListItem, DeliveryStatusCounts } from "@/types/api";

export interface WorkspaceDeliveryRow extends DeliveryListItem {
  projectName: string;
}

export interface WorkspaceDeliveries {
  /** Totals summed from each project's PostgreSQL-computed summary. */
  counts: DeliveryStatusCounts;
  /** Newest deliveries across all projects (one page per project). */
  recent: WorkspaceDeliveryRow[];
  loading: boolean;
  error: string | null;
  failedProjects: number;
  reload: () => void;
}

const EMPTY_COUNTS: DeliveryStatusCounts = {
  pending: 0,
  processing: 0,
  success: 0,
  failed: 0,
  total: 0,
};

/**
 * There is no workspace-wide delivery endpoint, so this fans out one
 * GET /projects/:id/deliveries per project.
 *
 * The counts are exact: the backend computes the per-status summary with SQL
 * over the whole project, so they do not depend on the page size used here.
 * Only the "recent" list is limited per project.
 */
export function useWorkspaceDeliveries(recentPerProject = 5, recentLimit = 8): WorkspaceDeliveries {
  const { projects, loading: projectsLoading } = useProjects();
  const [counts, setCounts] = useState<DeliveryStatusCounts>(EMPTY_COUNTS);
  const [recent, setRecent] = useState<WorkspaceDeliveryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedProjects, setFailedProjects] = useState(0);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  useEffect(() => {
    if (projects.length === 0) {
      setCounts(EMPTY_COUNTS);
      setRecent([]);
      setFailedProjects(0);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    void (async () => {
      const results = await Promise.allSettled(
        projects.map(async (project) => {
          const page = await listProjectDeliveries({
            projectId: project.id,
            limit: recentPerProject,
            page: 1,
          });

          return {
            projectName: project.name,
            summary: page.summary,
            rows: page.data,
          };
        }),
      );

      if (cancelled) return;

      const totals: DeliveryStatusCounts = { ...EMPTY_COUNTS };
      const collected: WorkspaceDeliveryRow[] = [];
      let failures = 0;
      let firstError: string | null = null;

      for (const result of results) {
        if (result.status === "fulfilled") {
          totals.pending += result.value.summary.pending;
          totals.processing += result.value.summary.processing;
          totals.success += result.value.summary.success;
          totals.failed += result.value.summary.failed;
          totals.total += result.value.summary.total;

          collected.push(
            ...result.value.rows.map((row) => ({ ...row, projectName: result.value.projectName })),
          );
        } else {
          failures += 1;
          firstError ??= toErrorMessage(result.reason);
        }
      }

      collected.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

      setCounts(totals);
      setRecent(collected.slice(0, recentLimit));
      setFailedProjects(failures);
      setError(failures > 0 ? firstError : null);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [projects, reloadToken, recentPerProject, recentLimit]);

  return {
    counts,
    recent,
    loading: loading || projectsLoading,
    error,
    failedProjects,
    reload,
  };
}
