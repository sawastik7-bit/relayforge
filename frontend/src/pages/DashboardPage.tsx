import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Boxes,
  Gauge,
  Plus,
  RefreshCw,
  Send,
  Truck,
  Webhook,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useProjects } from "@/context/ProjectsContext";
import { useSessionActivity } from "@/context/SessionActivityContext";
import { useWorkspaceOverview } from "@/hooks/useWorkspaceOverview";
import { useWorkspaceDeliveries } from "@/hooks/useWorkspaceDeliveries";
import { useAsyncData } from "@/hooks/useAsyncData";
import { fetchApiProcessMetrics } from "@/api/metrics";
import {
  formatDateTime,
  formatDuration,
  formatNumber,
  formatRelative,
  pluralize,
  truncateMiddle,
} from "@/utils/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Button } from "@/components/ui/Button";
import { Badge, ActivePill, DeliveryStatusPill } from "@/components/ui/Badge";
import { CopyButton } from "@/components/ui/CopyButton";
import { TBody, TD, TH, THead, TR, TableWrap } from "@/components/ui/Table";
import {
  EmptyState,
  ErrorState,
  SkeletonCards,
  SkeletonTable,
} from "@/components/ui/States";
import { StatusMixChart } from "@/components/charts/MetricsCharts";

export function DashboardPage() {
  const { user } = useAuth();
  const { projects, loading: projectsLoading } = useProjects();
  const overview = useWorkspaceOverview();
  const deliveryData = useWorkspaceDeliveries();
  const { events, deliveries } = useSessionActivity();
  const navigate = useNavigate();
  const [refreshing, setRefreshing] = useState(false);

  const metrics = useAsyncData(fetchApiProcessMetrics, []);

  const firstName = user?.name?.split(" ")[0] ?? "there";

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    overview.reload();
    deliveryData.reload();
    await metrics.refetch();
    setRefreshing(false);
  }, [metrics, overview, deliveryData]);

  const deliveryCounts = deliveryData.counts;
  const settled = deliveryCounts.success + deliveryCounts.failed;
  const successRate = settled > 0 ? (deliveryCounts.success / settled) * 100 : null;

  const sessionSummary = useMemo(() => {
    const byStatus = { pending: 0, processing: 0, success: 0, failed: 0 };
    for (const delivery of deliveries) byStatus[delivery.status] += 1;
    return byStatus;
  }, [deliveries]);

  const recentEndpoints = overview.endpoints.slice(0, 6);

  return (
    <div className="animate-fade-up">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Live view of your RelayForge workspace — projects, registered endpoints, delivery outcomes and API traffic, all read from the backend."
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={() => void refreshAll()}
              loading={refreshing}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button variant="primary" size="md" onClick={() => navigate("/projects?new=1")}>
              <Plus className="h-3.5 w-3.5" />
              New project
            </Button>
          </>
        }
      />

      {projectsLoading && overview.loading ? (
        <SkeletonCards count={4} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Projects"
            value={formatNumber(projects.length)}
            hint={projects.length === 0 ? "Create your first project" : "Owned by your account"}
            icon={<Boxes className="h-3.5 w-3.5" />}
            tone="brand"
          />
          <StatCard
            label="Webhook endpoints"
            value={formatNumber(overview.endpointCount)}
            hint={`${overview.activeCount} active · ${overview.inactiveCount} inactive`}
            icon={<Webhook className="h-3.5 w-3.5" />}
          />
          <StatCard
            label="API requests"
            value={metrics.data ? formatNumber(metrics.data.totalRequests) : "—"}
            hint={
              metrics.data
                ? `${formatNumber(metrics.data.errorRequests)} server errors · since process start`
                : metrics.error
                  ? "Metrics endpoint unreachable"
                  : "Loading Prometheus metrics…"
            }
            icon={<Activity className="h-3.5 w-3.5" />}
          />
          <StatCard
            label="API p95 latency"
            value={metrics.data ? formatDuration(metrics.data.p95RequestMs) : "—"}
            hint={
              metrics.data
                ? `mean ${formatDuration(metrics.data.avgRequestMs)} across ${formatNumber(
                    metrics.data.routes.length,
                  )} routes`
                : "From relayforge_http_request_duration_seconds"
            }
            icon={<Gauge className="h-3.5 w-3.5" />}
            tone="ok"
          />
        </div>
      )}

      {overview.error && (
        <Card className="mt-3 border-danger/25">
          <ErrorState
            title="Some endpoint data could not be loaded"
            message={`${overview.error}${
              overview.failedProjects > 0
                ? ` (${overview.failedProjects} project${overview.failedProjects === 1 ? "" : "s"} failed)`
                : ""
            }`}
            onRetry={overview.reload}
          />
        </Card>
      )}

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Delivery health"
            description="Counts read from the deliveries table in PostgreSQL across every project you own."
            icon={<Truck className="h-3.5 w-3.5" />}
            actions={
              <Link
                to="/deliveries"
                className="inline-flex items-center gap-1 text-[11.5px] text-ink-3 transition-colors hover:text-ink"
              >
                Open deliveries
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            }
          />
          {deliveryData.error && (
            <ErrorState
              title="Delivery counts could not be loaded"
              message={`${deliveryData.error}${
                deliveryData.failedProjects > 0
                  ? ` (${deliveryData.failedProjects} project${
                      deliveryData.failedProjects === 1 ? "" : "s"
                    } failed)`
                  : ""
              }`}
              onRetry={deliveryData.reload}
              className="py-8"
            />
          )}
          {!deliveryData.error && deliveryData.loading && !deliveryCounts.total && (
            <div className="grid grid-cols-2 divide-line/60 sm:grid-cols-4 sm:divide-x">
              {["Successful", "Failed", "Pending", "Success rate"].map((label) => (
                <div key={label} className="border-b border-line/60 px-4 py-3.5 sm:border-b-0">
                  <p className="text-[11px] text-ink-3">{label}</p>
                  <p className="mt-1.5 font-mono text-[15px] text-ink-3">…</p>
                </div>
              ))}
            </div>
          )}
          {!deliveryData.error && (!deliveryData.loading || deliveryCounts.total > 0) && (
            <>
              <div className="grid grid-cols-2 divide-line/60 sm:grid-cols-4 sm:divide-x">
                {[
                  {
                    label: "Successful",
                    tone: "text-ok",
                    value: formatNumber(deliveryCounts.success),
                  },
                  {
                    label: "Failed",
                    tone: "text-danger",
                    value: formatNumber(deliveryCounts.failed),
                  },
                  {
                    label: "Pending",
                    tone: "text-warn",
                    value: formatNumber(deliveryCounts.pending + deliveryCounts.processing),
                  },
                  {
                    label: "Success rate",
                    tone: "text-ink-2",
                    value: successRate === null ? "—" : `${successRate.toFixed(1)}%`,
                  },
                ].map((item) => (
                  <div key={item.label} className="border-b border-line/60 px-4 py-3.5 sm:border-b-0">
                    <p className="text-[11px] text-ink-3">{item.label}</p>
                    <p className={`mt-1.5 font-mono text-[15px] ${item.tone}`}>{item.value}</p>
                  </div>
                ))}
              </div>
              {deliveryCounts.total === 0 ? (
                <EmptyState
                  title="No deliveries recorded yet"
                  description="Deliveries appear once an event is ingested for a project with an active endpoint."
                  className="py-8"
                  action={
                    <Button variant="secondary" size="sm" onClick={() => navigate("/events")}>
                      <Send className="h-3.5 w-3.5" />
                      Open event tester
                    </Button>
                  }
                />
              ) : (
                <>
                  <div className="border-t border-line px-4 py-2">
                    <p className="text-[10.5px] uppercase tracking-[0.08em] text-ink-3">
                      Latest deliveries
                    </p>
                  </div>
                  <TableWrap>
                    <THead>
                      <TH>Event</TH>
                      <TH className="hidden sm:table-cell">Project</TH>
                      <TH>Status</TH>
                      <TH className="hidden md:table-cell">Attempts</TH>
                      <TH className="hidden lg:table-cell">Created</TH>
                    </THead>
                    <TBody>
                      {deliveryData.recent.map((row) => (
                        <TR key={row.id}>
                          <TD className="max-w-[180px]">
                            <code className="block truncate font-mono text-[11.5px] text-ink">
                              {row.event_name}
                            </code>
                            <span className="font-mono text-[10px] text-ink-3">
                              {row.id.slice(0, 8)}…
                            </span>
                          </TD>
                          <TD className="hidden sm:table-cell">{row.projectName}</TD>
                          <TD>
                            <DeliveryStatusPill status={row.status} />
                          </TD>
                          <TD className="hidden font-mono text-[11.5px] md:table-cell">
                            {row.attempt_count}
                          </TD>
                          <TD
                            className="hidden whitespace-nowrap text-[11px] text-ink-3 lg:table-cell"
                            title={formatDateTime(row.created_at)}
                          >
                            {formatRelative(row.created_at)}
                          </TD>
                        </TR>
                      ))}
                    </TBody>
                  </TableWrap>
                </>
              )}
            </>
          )}
        </Card>

        <Card>
          <CardHeader
            title="HTTP response mix"
            description="Parsed from the Prometheus text endpoint."
            icon={<Gauge className="h-3.5 w-3.5" />}
          />
          <CardBody className="pt-2">
            {metrics.loading && <div className="skeleton h-[160px] rounded-lg" />}
            {!metrics.loading && metrics.error && (
              <ErrorState
                title="Metrics unavailable"
                message={metrics.error}
                onRetry={() => void metrics.refetch()}
                className="py-6"
              />
            )}
            {!metrics.loading && metrics.data && metrics.data.totalRequests === 0 && (
              <EmptyState
                title="No requests recorded yet"
                description="Counters start at zero when the API process boots."
                className="py-8"
              />
            )}
            {!metrics.loading && metrics.data && metrics.data.totalRequests > 0 && (
              <>
                <StatusMixChart statuses={metrics.data.statuses} />
                <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[11px] text-ink-3">
                  <span>Since process start</span>
                  <span>{formatRelative(metrics.data.fetchedAt)}</span>
                </div>
              </>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Recent endpoints"
            description="Newest webhook receivers across all of your projects."
            icon={<Webhook className="h-3.5 w-3.5" />}
            actions={
              <Link
                to="/projects"
                className="inline-flex items-center gap-1 text-[11.5px] text-ink-3 transition-colors hover:text-ink"
              >
                All projects
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            }
          />
          {overview.loading ? (
            <SkeletonTable rows={4} columns={4} />
          ) : recentEndpoints.length === 0 ? (
            <EmptyState
              title="No endpoints registered"
              description="Open a project and add an HTTPS receiver to start routing events."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate(projects[0] ? `/projects/${projects[0].id}` : "/projects")}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add endpoint
                </Button>
              }
            />
          ) : (
            <TableWrap>
              <THead>
                <TH>URL</TH>
                <TH>Project</TH>
                <TH>Status</TH>
                <TH>Created</TH>
              </THead>
              <TBody>
                {recentEndpoints.map((endpoint) => (
                  <TR key={endpoint.id}>
                    <TD className="max-w-[280px]">
                      <div className="flex min-w-0 items-center gap-1">
                        <code className="truncate font-mono text-[11.5px] text-ink-2" title={endpoint.url}>
                          {truncateMiddle(endpoint.url, 40)}
                        </code>
                        <CopyButton value={endpoint.url} size="icon" />
                      </div>
                    </TD>
                    <TD>
                      <Link
                        to={`/projects/${endpoint.project_id}`}
                        className="truncate text-[12px] text-ink-2 hover:text-ink hover:underline"
                      >
                        {endpoint.projectName}
                      </Link>
                    </TD>
                    <TD>
                      <ActivePill active={endpoint.is_active} />
                    </TD>
                    <TD className="whitespace-nowrap text-[11.5px] text-ink-3" title={formatDateTime(endpoint.created_at)}>
                      {formatRelative(endpoint.created_at)}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </TableWrap>
          )}
        </Card>

        <Card>
          <CardHeader
            title="This session"
            description="Events you submitted from this browser tab."
            icon={<Send className="h-3.5 w-3.5" />}
            actions={
              <Badge tone="warn" mono>
                local
              </Badge>
            }
          />
          {events.length === 0 ? (
            <EmptyState
              title="Nothing sent yet"
              description="Use the event tester to push a real event through the API and see the deliveries it creates."
              action={
                <Button variant="secondary" size="sm" onClick={() => navigate("/events")}>
                  <Send className="h-3.5 w-3.5" />
                  Open event tester
                </Button>
              }
              className="py-8"
            />
          ) : (
            <>
              <div className="grid grid-cols-2 divide-x divide-line/60 border-b border-line">
                <div className="px-4 py-3">
                  <p className="text-[11px] text-ink-3">Events sent</p>
                  <p className="mt-1 font-mono text-[15px] text-ink">{events.length}</p>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[11px] text-ink-3">Deliveries created</p>
                  <p className="mt-1 font-mono text-[15px] text-ink">{deliveries.length}</p>
                </div>
              </div>
              <ul className="divide-y divide-line/60">
                {events.slice(0, 4).map((event) => (
                  <li key={event.eventId} className="px-4 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <code className="truncate font-mono text-[11.5px] text-ink-2">
                        {event.eventName}
                      </code>
                      <span className="shrink-0 text-[10.5px] text-ink-3">
                        {formatRelative(event.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[10.5px] text-ink-3">
                      {event.projectName} · {event.deliveries.length}{" "}
                      {pluralize(event.deliveries.length, "delivery", "deliveries")}
                    </p>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between border-t border-line px-4 py-2.5">
                <span className="text-[11px] text-ink-3">
                  {sessionSummary.success} ok · {sessionSummary.failed} failed
                </span>
                <Link
                  to="/deliveries"
                  className="inline-flex items-center gap-1 text-[11.5px] text-ink-3 transition-colors hover:text-ink"
                >
                  View
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            </>
          )}
        </Card>
      </div>

      {overview.endpointCount > 0 && (
        <Card className="mt-3">
          <CardHeader
            title="Endpoint status"
            description="Endpoints accept events only while active; inactive ones are skipped at fan-out."
          />
          <CardBody className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-ok" />
              <span className="text-[12px] text-ink-2">{overview.activeCount} active</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-ink-3" />
              <span className="text-[12px] text-ink-2">{overview.inactiveCount} inactive</span>
            </div>
            <div className="ml-auto flex items-center gap-2 text-[11px] text-ink-3">
              {deliveryData.recent[0] && (
                <span className="flex items-center gap-1.5">
                  latest delivery
                  <DeliveryStatusPill status={deliveryData.recent[0].status} />
                </span>
              )}
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
