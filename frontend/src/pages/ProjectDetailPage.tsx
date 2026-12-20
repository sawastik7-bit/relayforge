import { useCallback, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowUpRight,
  Boxes,
  CalendarClock,
  KeyRound,
  Layers,
  Pencil,
  Send,
  Trash2,
  Webhook,
} from "lucide-react";
import { toast } from "sonner";
import { getProject, deleteProject } from "@/api/projects";
import { listEndpoints } from "@/api/endpoints";
import { listProjectDeliveries } from "@/api/deliveries";
import { toErrorMessage } from "@/api/client";
import { readProjectKeys } from "@/api/tokenStore";
import { useProjects } from "@/context/ProjectsContext";
import { useAsyncData } from "@/hooks/useAsyncData";
import { API_BASE_URL } from "@/api/client";
import { formatDateTime, formatRelative } from "@/utils/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge, ActivePill, DeliveryStatusPill } from "@/components/ui/Badge";
import { CopyButton, CopyableValue } from "@/components/ui/CopyButton";
import { Tabs } from "@/components/ui/Tabs";
import { ConfirmDialog } from "@/components/ui/Modal";
import { EmptyState, ErrorState, SkeletonText } from "@/components/ui/States";
import { ProjectFormDialog } from "@/components/projects/ProjectFormDialog";
import { EndpointsPanel } from "@/components/projects/EndpointsPanel";
import { ApiKeysPanel } from "@/components/projects/ApiKeysPanel";
import type { WebhookEndpoint } from "@/types/api";

type TabId = "overview" | "endpoints" | "keys";

export function ProjectDetailPage() {
  const { projectId = "" } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { remove, upsert } = useProjects();

  const [tab, setTab] = useState<TabId>("overview");
  const [editOpen, setEditOpen] = useState(
    Boolean((location.state as { edit?: boolean } | null)?.edit),
  );
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const projectQuery = useAsyncData(() => getProject(projectId), [projectId]);
  const endpointsQuery = useAsyncData(() => listEndpoints(projectId), [projectId]);

  // Real delivery feed for this project (PostgreSQL, newest 5).
  const deliveriesQuery = useAsyncData(
    () => listProjectDeliveries({ projectId, limit: 5, page: 1 }),
    [projectId],
  );

  const endpoints = useMemo<WebhookEndpoint[]>(() => endpointsQuery.data ?? [], [endpointsQuery.data]);
  const activeCount = endpoints.filter((endpoint) => endpoint.is_active).length;

  const sessionKey = useMemo(() => readProjectKeys()[projectId] ?? null, [projectId]);

  const handleCreated = useCallback(
    (endpoint: WebhookEndpoint) => endpointsQuery.mutate((current) => [endpoint, ...(current ?? [])]),
    [endpointsQuery],
  );

  const handleDeleted = useCallback(
    (endpointId: string) =>
      endpointsQuery.mutate((current) => (current ?? []).filter((item) => item.id !== endpointId)),
    [endpointsQuery],
  );

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteProject(projectId);
      remove(projectId);
      toast.success("Project deleted");
      navigate("/projects", { replace: true });
    } catch (error) {
      toast.error(toErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  if (projectQuery.loading && !projectQuery.data) {
    return (
      <div className="animate-fade-up">
        <PageHeader title="Loading project…" crumbs={[{ label: "Projects", to: "/projects" }]} />
        <Card>
          <CardBody>
            <SkeletonText lines={4} />
          </CardBody>
        </Card>
      </div>
    );
  }

  if (projectQuery.error || !projectQuery.data) {
    return (
      <div className="animate-fade-up">
        <PageHeader
          title="Project"
          crumbs={[{ label: "Projects", to: "/projects" }, { label: "Not found" }]}
        />
        <Card>
          <ErrorState
            title="Project could not be loaded"
            message={projectQuery.error ?? "Project not found"}
            onRetry={() => void projectQuery.refetch()}
          />
        </Card>
      </div>
    );
  }

  const project = projectQuery.data;

  const curlSnippet = `curl -X POST ${API_BASE_URL}/relayforge/events \\
  -H "Authorization: Bearer $RELAYFORGE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"event_name":"order.created","payload":{"order_id":"ord_123","total":49.99}}'`;

  return (
    <div className="animate-fade-up">
      <PageHeader
        title={project.name}
        description={project.description?.trim() ? project.description : "No description set."}
        crumbs={[{ label: "Projects", to: "/projects" }, { label: project.name }]}
        actions={
          <>
            <Button variant="secondary" size="md" onClick={() => setEditOpen(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={() => navigate(`/events?project=${project.id}`)}
            >
              <Send className="h-3.5 w-3.5" />
              Send event
            </Button>
            <Button
              variant="danger"
              size="md"
              onClick={() => setDeleteOpen(true)}
              aria-label="Delete project"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone="neutral" mono>
          id {project.id.slice(0, 8)}…
        </Badge>
        <Badge tone="ok">{activeCount} active endpoints</Badge>
        <Badge tone="neutral">updated {formatRelative(project.updated_at)}</Badge>
      </div>

      <Tabs
        tabs={[
          { id: "overview", label: "Overview", icon: <Layers className="h-3.5 w-3.5" /> },
          {
            id: "endpoints",
            label: "Endpoints",
            icon: <Webhook className="h-3.5 w-3.5" />,
            count: endpoints.length,
          },
          { id: "keys", label: "API keys", icon: <KeyRound className="h-3.5 w-3.5" /> },
        ]}
        active={tab}
        onChange={(id) => setTab(id as TabId)}
        className="mb-4"
      />

      {tab === "overview" && (
        <div className="grid gap-3 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader
              title="Project details"
              description="Stored by the RelayForge API as-is."
              icon={<Boxes className="h-3.5 w-3.5" />}
              actions={
                <Button variant="ghost" size="sm" onClick={() => setEditOpen(true)}>
                  <Pencil className="h-3 w-3" />
                  Edit
                </Button>
              }
            />
            <CardBody className="divide-y divide-line/60">
              <div className="grid gap-4 pb-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-ink-3">Name</p>
                  <p className="mt-1 text-[13px] text-ink">{project.name}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-ink-3">Project ID</p>
                  <div className="mt-1">
                    <CopyableValue value={project.id} />
                  </div>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-ink-3">Created</p>
                  <p className="mt-1 text-[12.5px] text-ink-2">{formatDateTime(project.created_at)}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-ink-3">Last updated</p>
                  <p className="mt-1 text-[12.5px] text-ink-2">{formatDateTime(project.updated_at)}</p>
                </div>
              </div>

              <div className="py-4">
                <p className="text-[11px] uppercase tracking-[0.08em] text-ink-3">Description</p>
                <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-relaxed text-ink-2">
                  {project.description?.trim() ? project.description : "—"}
                </p>
              </div>

              <div className="grid gap-4 pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-ink-3">Endpoints</p>
                  <p className="mt-1 flex items-center gap-2 text-[12.5px] text-ink-2">
                    {endpoints.length} total
                    <ActivePill active={activeCount > 0} />
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-ink-3">Owner</p>
                  <p className="mt-1 text-[12.5px] text-ink-2">Your account</p>
                </div>
              </div>
            </CardBody>
          </Card>

          <div className="space-y-3">
            <Card>
              <CardHeader
                title="Send a test event"
                description="Uses the ingestion API with a project key."
                icon={<Send className="h-3.5 w-3.5" />}
              />
              <CardBody className="space-y-3">
                <p className="text-[12px] leading-relaxed text-ink-3">
                  {sessionKey
                    ? "A key created in this tab is ready to use."
                    : "No key from this tab yet — create one under API keys, or paste an existing key in the tester."}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate(`/events?project=${project.id}`)}
                  className="w-full"
                >
                  Open event tester
                  <ArrowUpRight className="h-3 w-3" />
                </Button>
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Recent deliveries"
                description="Newest rows from the deliveries table for this project."
                icon={<CalendarClock className="h-3.5 w-3.5" />}
                actions={
                  deliveriesQuery.data ? (
                    <Badge tone="neutral" mono>
                      {deliveriesQuery.data.summary.total} total
                    </Badge>
                  ) : null
                }
              />
              {deliveriesQuery.loading && !deliveriesQuery.data ? (
                <CardBody>
                  <SkeletonText lines={3} />
                </CardBody>
              ) : deliveriesQuery.error && !deliveriesQuery.data ? (
                <ErrorState
                  title="Deliveries could not be loaded"
                  message={deliveriesQuery.error}
                  onRetry={() => void deliveriesQuery.refetch()}
                  className="py-8"
                />
              ) : (deliveriesQuery.data?.data.length ?? 0) === 0 ? (
                <CardBody>
                  <p className="text-[12px] leading-relaxed text-ink-3">
                    No deliveries yet. They are created when an event is ingested and this project
                    has at least one active endpoint.
                  </p>
                </CardBody>
              ) : (
                <ul className="divide-y divide-line/60">
                  {deliveriesQuery.data?.data.map((delivery) => (
                    <li key={delivery.id} className="px-4 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <code className="truncate font-mono text-[11.5px] text-ink-2">
                          {delivery.event_name}
                        </code>
                        <DeliveryStatusPill status={delivery.status} />
                      </div>
                      <p className="mt-0.5 truncate text-[10.5px] text-ink-3">
                        {delivery.attempt_count}{" "}
                        {delivery.attempt_count === 1 ? "attempt" : "attempts"} ·{" "}
                        {formatRelative(delivery.updated_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              <div className="border-t border-line px-4 py-2.5">
                <Link
                  to="/deliveries"
                  className="inline-flex items-center gap-1 text-[11.5px] text-ink-3 transition-colors hover:text-ink"
                >
                  All deliveries with attempt history
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            </Card>
          </div>

          <Card className="lg:col-span-3">
            <CardHeader
              title="Ingestion quick start"
              description="Post an event with any active key for this project."
              actions={
                sessionKey ? (
                  <Badge tone="ok">key available in this tab</Badge>
                ) : (
                  <Badge tone="warn">no key in this tab</Badge>
                )
              }
            />
            <CardBody className="space-y-3">
              <div className="relative rounded-lg border border-line bg-[#080a0f]">
                <div className="flex items-center justify-between border-b border-line/70 px-3 py-1.5">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-3">
                    curl
                  </span>
                  <CopyButton value={curlSnippet} label="Copy" />
                </div>
                <pre className="overflow-x-auto whitespace-pre-wrap break-words p-3 font-mono text-[11.5px] leading-relaxed text-ink-2 sm:whitespace-pre">
                  {curlSnippet}
                </pre>
              </div>
              <p className="text-[11.5px] leading-relaxed text-ink-3">
                Every active endpoint in this project receives the event. The response includes the
                created event and one delivery record per endpoint.
              </p>
            </CardBody>
          </Card>
        </div>
      )}

      {tab === "endpoints" && (
        <EndpointsPanel
          projectId={project.id}
          endpoints={endpoints}
          loading={endpointsQuery.loading}
          error={endpointsQuery.error}
          onRefresh={() => void endpointsQuery.refetch()}
          onCreated={handleCreated}
          onDeleted={handleDeleted}
        />
      )}

      {tab === "keys" && <ApiKeysPanel project={project} />}

      {tab === "overview" && endpoints.length === 0 && (
        <Card className="mt-3">
          <EmptyState
            title="This project has no endpoints"
            description="Without an active endpoint, events are stored but nothing is delivered."
            action={
              <Button variant="primary" size="sm" onClick={() => setTab("endpoints")}>
                <Webhook className="h-3.5 w-3.5" />
                Add an endpoint
              </Button>
            }
          />
        </Card>
      )}

      <p className="mt-4 text-[11px] text-ink-3">
        Looking for delivery results?{" "}
        <Link to="/deliveries" className="text-ink-2 underline decoration-line-strong hover:text-ink">
          Delivery history
        </Link>{" "}
        explains what the API currently exposes.
      </p>

      <ProjectFormDialog
        open={editOpen}
        project={project}
        onClose={() => setEditOpen(false)}
        onSaved={(saved) => {
          upsert(saved);
          void projectQuery.refetch();
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this project?"
        description={
          <>
            <strong className="text-ink">{project.name}</strong> and its endpoints will be deleted.
            This cannot be undone.
          </>
        }
        confirmLabel="Delete project"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
}
