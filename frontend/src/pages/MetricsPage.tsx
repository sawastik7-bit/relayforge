import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ChevronDown,
  Clock,
  Gauge,
  Pause,
  Play,
  RefreshCw,
  ServerCog,
  TriangleAlert,
} from "lucide-react";
import {
  fetchApiProcessMetrics,
  fetchWorkerMetrics,
  type DeliveryMetrics,
} from "@/api/metrics";
import { API_BASE_URL } from "@/api/client";
import { useAsyncData } from "@/hooks/useAsyncData";
import { formatDateTime, formatDuration, formatNumber, formatRelative } from "@/utils/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { StatCard, MetricRow } from "@/components/ui/StatCard";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { CopyButton } from "@/components/ui/CopyButton";
import { EmptyState, ErrorState, UnavailableState } from "@/components/ui/States";
import { RouteTrafficChart } from "@/components/charts/MetricsCharts";

const REFRESH_MS = 15_000;

function DeliveryMetricsGrid({
  metrics,
  emptyNote,
}: {
  metrics: DeliveryMetrics;
  emptyNote?: string;
}) {
  const total =
    metrics.deliveriesSuccess + metrics.deliveriesFailed + metrics.attemptsSuccess + metrics.attemptsFailure;

  return (
    <div className="space-y-1">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[
          { label: "Attempts (ok)", value: metrics.attemptsSuccess, tone: "text-ok" },
          { label: "Attempts (failed)", value: metrics.attemptsFailure, tone: "text-danger" },
          { label: "Retries", value: metrics.retries, tone: "text-warn" },
          { label: "Deliveries ok", value: metrics.deliveriesSuccess, tone: "text-ok" },
          { label: "Deliveries failed", value: metrics.deliveriesFailed, tone: "text-danger" },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border border-line bg-[#0a0c11] px-3 py-2">
            <p className="text-[10.5px] text-ink-3">{item.label}</p>
            <p className={`mt-1 font-mono text-[14px] tabular-nums ${item.tone}`}>
              {formatNumber(item.value)}
            </p>
          </div>
        ))}
        <div className="rounded-lg border border-line bg-[#0a0c11] px-3 py-2">
          <p className="text-[10.5px] text-ink-3">Mean duration</p>
          <p className="mt-1 font-mono text-[14px] text-ink-2">
            {formatDuration(metrics.avgDurationMs)}
          </p>
        </div>
      </div>
      {total === 0 && emptyNote && (
        <p className="pt-1.5 text-[11px] leading-relaxed text-ink-3">{emptyNote}</p>
      )}
    </div>
  );
}

export function MetricsPage() {
  const metrics = useAsyncData(fetchApiProcessMetrics, []);
  const worker = useAsyncData(fetchWorkerMetrics, []);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showRaw, setShowRaw] = useState(false);

  const refreshAll = useCallback(async () => {
    await Promise.allSettled([metrics.refetch(), worker.refetch()]);
  }, [metrics, worker]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void metrics.refetch();
    }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [autoRefresh, metrics]);

  const data = metrics.data;
  const errorRate = data && data.totalRequests > 0 ? (data.errorRequests / data.totalRequests) * 100 : null;

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Metrics"
        description="Live Prometheus metrics scraped from the API process. Delivered as Prometheus text format and parsed in the browser — no JSON assumption."
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={() => setAutoRefresh((value) => !value)}
              aria-pressed={autoRefresh}
            >
              {autoRefresh ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {autoRefresh ? "Pause" : "Resume"}
            </Button>
            <Button variant="secondary" size="md" onClick={() => void refreshAll()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge tone="neutral" mono>
          {API_BASE_URL}/metrics
        </Badge>
        {data && (
          <Badge tone="ok" mono>
            fetched {formatRelative(data.fetchedAt)}
          </Badge>
        )}
        {autoRefresh && <Badge tone="neutral">auto-refresh 15s</Badge>}
      </div>

      {metrics.loading && !data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton h-[104px] rounded-[14px]" />
          ))}
        </div>
      ) : metrics.error && !data ? (
        <Card>
          <ErrorState
            title="Metrics endpoint unreachable"
            message={`${metrics.error} The backend serves /metrics as unauthenticated Prometheus text; if it responds but the browser blocks it, CORS is the cause and the backend would need to allow this origin.`}
            onRetry={() => void metrics.refetch()}
          />
        </Card>
      ) : data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="HTTP requests"
              value={formatNumber(data.totalRequests)}
              hint="Sum of relayforge_http_requests_total"
              icon={<Activity className="h-3.5 w-3.5" />}
              tone="brand"
            />
            <StatCard
              label="Server errors (5xx)"
              value={formatNumber(data.errorRequests)}
              hint={errorRate === null ? "No traffic yet" : `${errorRate.toFixed(2)}% of all requests`}
              icon={<TriangleAlert className="h-3.5 w-3.5" />}
              tone={data.errorRequests > 0 ? "danger" : "ok"}
            />
            <StatCard
              label="Mean request duration"
              value={formatDuration(data.avgRequestMs)}
              hint="histogram _sum / _count"
              icon={<Clock className="h-3.5 w-3.5" />}
            />
            <StatCard
              label="p95 request duration"
              value={formatDuration(data.p95RequestMs)}
              hint="Interpolated from histogram buckets"
              icon={<Gauge className="h-3.5 w-3.5" />}
              tone="ok"
            />
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-3">
            <Card className="self-start lg:col-span-2">
              <CardHeader
                title="Requests by route"
                description="Using Express route templates, so ids never explode the cardinality."
                icon={<Activity className="h-3.5 w-3.5" />}
                actions={<Badge tone="neutral">{data.routes.length} routes</Badge>}
              />
              <CardBody className="pt-3">
                {data.routes.length === 0 ? (
                  <EmptyState
                    title="No requests recorded"
                    description="Counters are per-process and start at zero on boot."
                    className="py-8"
                  />
                ) : (
                  <RouteTrafficChart routes={data.routes} />
                )}
              </CardBody>
            </Card>

            <Card className="self-start">
              <CardHeader
                title="Response classes"
                description="Distribution across status codes."
                icon={<Gauge className="h-3.5 w-3.5" />}
              />
              <CardBody className="pt-2">
                {data.statuses.length === 0 ? (
                  <p className="py-6 text-center text-[12px] text-ink-3">No samples yet.</p>
                ) : (
                  <div>
                    {data.statuses.map((status) => {
                      const share = data.totalRequests
                        ? (status.requests / data.totalRequests) * 100
                        : 0;
                      return (
                        <div key={status.statusClass} className="py-1.5">
                          <div className="flex items-center justify-between text-[11.5px]">
                            <span className="font-mono text-ink-2">{status.statusClass}</span>
                            <span className="text-ink-3">
                              {formatNumber(status.requests)} · {share.toFixed(1)}%
                            </span>
                          </div>
                          <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-3">
                            <div
                              className="h-full rounded-full bg-brand"
                              style={{ width: `${Math.max(2, share)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardBody>
            </Card>
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Delivery counters — API process"
                description="Registered in the same process that serves /metrics."
                icon={<ServerCog className="h-3.5 w-3.5" />}
                actions={<Badge tone="neutral" mono>registry: api</Badge>}
              />
              {data.delivery.observed ? (
                <CardBody className="space-y-3">
                  <DeliveryMetricsGrid metrics={data.delivery} />
                  <div className="border-t border-line pt-2">
                    <MetricRow
                      label="delivery_duration p95"
                      value={formatDuration(data.delivery.p95DurationMs)}
                    />
                    <MetricRow label="Exported samples" value={formatNumber(data.samples.length)} />
                    <MetricRow label="Snapshot" value={formatDateTime(data.fetchedAt)} />
                  </div>
                </CardBody>
              ) : (
                <UnavailableState
                  title="Delivery counters are not measured in the API process"
                  description={
                    <>
                      The API registry declares these counters but never increments them — the
                      BullMQ worker is the only writer, and it keeps its own registry in its own
                      process. Printing the declared zeros here would read as “0 deliveries”, so
                      this card shows nothing until the API process actually observes a delivery.
                      Use the worker card for real numbers.
                    </>
                  }
                  requirement="Worker registry: GET http://localhost:9464/metrics (CORS enabled)"
                />
              )}
            </Card>

            <Card>
              <CardHeader
                title="Delivery counters — worker process"
                description="The worker exposes its own /metrics on port 9464."
                icon={<ServerCog className="h-3.5 w-3.5" />}
                actions={
                  <Badge tone={worker.data?.available ? "ok" : "warn"} mono>
                    registry: worker
                  </Badge>
                }
              />
              {worker.data?.available && worker.data.delivery?.observed ? (
                <CardBody>
                  <DeliveryMetricsGrid metrics={worker.data.delivery} />
                  <p className="mt-2 text-[11px] text-ink-3">
                    Source: <span className="font-mono">{worker.data.url}</span> · counters reset
                    when the worker restarts
                  </p>
                </CardBody>
              ) : worker.data?.available && worker.data.delivery ? (
                <CardBody className="space-y-2">
                  <Badge tone="neutral" mono>
                    reachable · no observations yet
                  </Badge>
                  <p className="text-[12px] leading-relaxed text-ink-3">
                    The worker registry at <span className="font-mono">{worker.data.url}</span> is
                    reachable but reports no delivery activity since it started. Nothing is faked in
                    its place: the counters stay blank instead of being rendered as zeros.
                  </p>
                </CardBody>
              ) : (
                <UnavailableState
                  title="Worker metrics are unreachable from this browser"
                  description={
                    <>
                      {worker.data?.reason ??
                        "The worker's /metrics could not be read. It may not be running, or the port is not reachable from this host."}
                      <span className="mt-2 block">
                        Nothing is faked in its place: delivery outcome numbers stay blank on this
                        page rather than showing a misleading zero.
                      </span>
                    </>
                  }
                  requirement="Start the worker (node dist/queues/delivery.worker.js) or set VITE_WORKER_METRICS_URL to a reachable mirror of http://localhost:9464/metrics"
                  action={
                    <Button variant="secondary" size="sm" onClick={() => void worker.refetch()}>
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry
                    </Button>
                  }
                />
              )}
            </Card>
          </div>

          <Card className="mt-3">
            <CardHeader
              title="Raw Prometheus exposition"
              description="Exactly what the endpoint returned, untouched."
              icon={<ChevronDown className="h-3.5 w-3.5" />}
              actions={
                <>
                  <CopyButton value={data.raw} label="Copy" />
                  <Button variant="ghost" size="sm" onClick={() => setShowRaw((value) => !value)}>
                    {showRaw ? "Hide" : "Show"}
                  </Button>
                </>
              }
            />
            {showRaw && (
              <CardBody className="pt-3">
                <pre className="max-h-[420px] overflow-auto rounded-lg border border-line bg-[#080a0f] p-3 font-mono text-[10.5px] leading-relaxed text-ink-2">
                  {data.raw}
                </pre>
              </CardBody>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}
