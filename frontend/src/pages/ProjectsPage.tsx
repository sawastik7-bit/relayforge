import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Boxes, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteProject } from "@/api/projects";
import { toErrorMessage } from "@/api/client";
import { useProjects } from "@/context/ProjectsContext";
import { formatRelative } from "@/utils/format";
import type { Project } from "@/types/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import { ConfirmDialog } from "@/components/ui/Modal";
import { EmptyState, ErrorState, SkeletonTable } from "@/components/ui/States";
import { ProjectFormDialog } from "@/components/projects/ProjectFormDialog";

function ProjectCard({
  project,
  onDelete,
}: {
  project: Project;
  onDelete: (project: Project) => void;
}) {
  return (
    <div className="group relative flex flex-col rounded-[14px] border border-line bg-surface/90 p-4 transition-colors hover:border-line-strong">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-3">
            <Boxes className="h-3.5 w-3.5" />
          </span>
          <Link
            to={`/projects/${project.id}`}
            className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-ink hover:text-brand-ink"
          >
            {project.name}
          </Link>
        </div>
        <div className="flex shrink-0 items-center opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
          <Link to={`/projects/${project.id}`} state={{ edit: true }} aria-label={`Edit ${project.name}`}>
            <Button variant="ghost" size="icon" aria-label="Edit project" tabIndex={-1}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Delete ${project.name}`}
            onClick={() => onDelete(project)}
            className="hover:text-danger"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <p className="mt-2 line-clamp-2 min-h-[32px] text-[12px] leading-relaxed text-ink-3">
        {project.description?.trim() ? project.description : "No description"}
      </p>

      <div className="mt-3 flex items-center justify-between border-t border-line/70 pt-2.5">
        <div className="flex min-w-0 items-center gap-1">
          <code className="truncate font-mono text-[10.5px] text-ink-3" title={project.id}>
            {project.id.slice(0, 8)}…
          </code>
          <CopyButton value={project.id} size="icon" />
        </div>
        <span className="shrink-0 text-[10.5px] text-ink-3">
          created {formatRelative(project.created_at)}
        </span>
      </div>

      <Link
        to={`/projects/${project.id}`}
        className="mt-2.5 inline-flex items-center gap-1 text-[11.5px] font-medium text-ink-3 transition-colors hover:text-ink"
      >
        Open project
        <ArrowRight className="h-3 w-3" />
      </Link>
    </div>
  );
}

export function ProjectsPage() {
  const { projects, loading, error, refresh, remove } = useProjects();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(searchParams.get("new") === "1");
  const [pendingDelete, setPendingDelete] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return projects;
    return projects.filter(
      (project) =>
        project.name.toLowerCase().includes(term) ||
        (project.description ?? "").toLowerCase().includes(term),
    );
  }, [projects, query]);

  const closeCreate = () => {
    setCreateOpen(false);
    if (searchParams.get("new") === "1") {
      const next = new URLSearchParams(searchParams);
      next.delete("new");
      setSearchParams(next, { replace: true });
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteProject(pendingDelete.id);
      remove(pendingDelete.id);
      toast.success(`Deleted “${pendingDelete.name}”`);
      setPendingDelete(null);
    } catch (deleteError) {
      toast.error(toErrorMessage(deleteError));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Projects"
        description="Each project owns its endpoints, API keys and event stream."
        actions={
          <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New project
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-[280px]">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search projects"
            aria-label="Search projects"
            className="pl-8"
          />
        </div>
        <p className="text-[11.5px] text-ink-3">
          {filtered.length} of {projects.length} shown
        </p>
      </div>

      {loading && projects.length === 0 ? (
        <Card>
          <SkeletonTable rows={3} columns={3} />
        </Card>
      ) : error && projects.length === 0 ? (
        <Card>
          <ErrorState message={error} onRetry={() => void refresh()} />
        </Card>
      ) : projects.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Boxes className="h-5 w-5" />}
            title="No projects yet"
            description="Create a project to register webhook endpoints and generate a project API key for ingestion."
            action={
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Create project
              </Button>
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            title="No matches"
            description={`No project matches “${query}”.`}
            action={
              <Button variant="secondary" size="sm" onClick={() => setQuery("")}>
                Clear search
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => (
            <ProjectCard key={project.id} project={project} onDelete={setPendingDelete} />
          ))}
        </div>
      )}

      {error && projects.length > 0 && (
        <p className="mt-3 text-[11.5px] text-danger">{error}</p>
      )}

      <div className="mt-6 rounded-[14px] border border-line bg-surface/60 p-4">
        <p className="text-[11.5px] text-ink-3">
          Deleting a project removes its endpoints and stops new deliveries. This cannot be undone.
        </p>
      </div>

      <ProjectFormDialog
        open={createOpen}
        onClose={closeCreate}
        onSaved={(project) => navigate(`/projects/${project.id}`)}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete project?"
        description={
          <>
            <strong className="text-ink">{pendingDelete?.name}</strong> and its endpoints will be
            removed. Events already fan-out to deliveries that are in flight.
          </>
        }
        confirmLabel="Delete project"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
}
