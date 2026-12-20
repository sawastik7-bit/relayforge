import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Info,
  RefreshCw,
  Send,
  Truck,
} from "lucide-react";
import { getDeliveryWithAttempts, listProjectDeliveries } from "@/api/deliveries";
import { toErrorMessage } from "@/api/client";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useProjects } from "@/context/ProjectsContext";
import {
  formatDateTime,
  formatDuration,
  formatNumber,
  formatRelative,
  truncateMiddle,
} from "@/utils/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge, DeliveryStatusPill } from "@/components/ui/Badge";
import { CopyButton } from "@/components/ui/CopyButton";
import { Select } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, SkeletonTable } from "@/components/ui/States";
import { TBody, TD, TH, THead, TR, TableWrap } from "@/components/ui/Table";
import type {
  DeliveryAttempt,
  DeliveryDetail,
  DeliveryStatus,
  DeliveryStatusCounts,
} from "@/types/api";

const PAGE_SIZE = 10;

const statusOptions: Array<{ value: "all" | DeliveryStatus; label: string }> = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "success", label: "Success" },
  { value: "failed", label: "Failed" },
];

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[130px_1fr] items-start gap-3 border-b border-line/60 py-2 last:border-0">
      <p className="text-[11px] uppercase tracking-[0.07em] text-ink-3">{label}</p>
      <div className="min-w-0 text-[12px] text-ink-2">{children}</div>
    </div>
  );
}

function SummaryChips({ summary }: { summary: DeliveryStatusCounts }) {
  const items: Array<{ label: string; value: number; tone: "neutral" | "ok" | "danger" | "warn" }> = [
    { label: "success", value: summary.success, tone: "ok" },
    { label: "failed", value: summary.failed, tone: "danger" },
    { label: "pending", value: summary.pending, tone: "warn" },
    { label: "processing", value: summary.processing, tone: "neutral" },
  ];

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {items.map((item) => (
        <Badge key={item.label} tone={item.tone} mono>
          {item.label} {formatNumber(item.value)}
        </Badge>
      ))}
      <Badge tone="brand" mono>
        total {formatNumber(summary.total)}
      </Badge>
    </div>
  );
}

function AttemptRow({ attempt }: { attempt: DeliveryAttempt }) {
  const [open, setOpen] = useState(false);
  const hasBody = Boolean(attempt.response_body && attempt.response_body.length > 0);

  return (
    <div className="rounded-lg border border-line bg-[#0a0c11]">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        <span className="font-mono text-[11px] text-ink-3">#{attempt.attempt_number}</span>
        <Badge
          tone={
            attempt.status === "success"
              ? "ok"
              : attempt.status === "failed"
                ? "danger"
                : "warn"
          }
          mono
        >
          {attempt.status}
        </Badge>
        <Badge tone="neutral" mono>
          {attempt.http_status_code === null ? "no HTTP status" : `HTTP ${attempt.http_status_code}`}
        </Badge>
        <span className="text-[11px] text-ink-3">{formatDuration(attempt.duration_ms)}</span>
        <span className="ml-auto text-[11px] text-ink-3" title={formatDateTime(attempt.started_at)}>
          {formatRelative(attempt.started_at)}
        </span>
      </div>

      {attempt.error_message && (
        <div className="border-t border-line/60 px-3 py-2">
          <p className="text-[10.5px] uppercase tracking-[0.08em] text-ink-3">Error</p>
          <p className="mt-0.5 break-words font-mono text-[11px] text-danger">
            {attempt.error_message}
          </p>
        </div>
      )}

      <div className="border-t border-line/60 px-3 py-2">
        <div className="flex items-center justify-between">
          <p className="text-[10.5px] uppercase tracking-[0.08em] text-ink-3">
            Response body
            {attempt.response_body_truncated && " (truncated excerpt)"}
          </p>
          {hasBody && (
            <button
              type="button"
              className="text-[10.5px] text-ink-3 underline decoration-line-strong hover:text-ink"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? "Hide" : "Show"}
            </button>
          )}
        </div>
        {hasBody ? (
          open ? (
            <pre className="mt-1 max-h-[220px] overflow-auto whitespace-pre-wrap break-words rounded-md border border-line bg-black/40 p-2 font-mono text-[10.5px] leading-relaxed text-ink-2">
              {attempt.response_body}
            </pre>
          ) : (
            <p className="mt-0.5 truncate font-mono text-[10.5px] text-ink-3">
              {attempt.response_body?.slice(0, 120)}
            </p>
          )
        ) : (
          <p className="mt-0.5 font-mono text-[10.5px] text-ink-3">empty body</p>
        )}
        <p className="mt-1 text-[10px] text-ink-3">
          started {formatDateTime(attempt.started_at)} · completed{" "}
          {formatDateTime(attempt.completed_at)}
        </p>
      </div>
    </div>
  );
}

export function DeliveriesPage() {
  const { projects, loading: projectsLoading, error: projectsError } = useProjects();

  const [projectId, setProjectId] = useState<string>("");
  const [status, setStatus] = useState<"all" | DeliveryStatus>("all");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Keep the project selection valid as projects load or are deleted.
  useEffect(() => {
    if (projects.length === 0) {
      if (projectId !== "") setProjectId("");
      return;
    }

    if (!projects.some((project) => project.id === projectId)) {
      setProjectId(projects[0]!.id);
      setPage(1);
    }
  }, [projects, projectId]);

  const loader = useCallback(
    () =>
      listProjectDeliveries({
        projectId,
        page,
        limit: PAGE_SIZE,
        status,
      }),
    [projectId, page, status],
  );

  const deliveries = useAsyncData(loader, [projectId, page, status], {
    enabled: Boolean(projectId),
  });

  const data = deliveries.data;
  const rows = data?.data ?? [];
  const totalPages = data?.totalPages ?? 1;

  // Detail drawer: delivery + attempts, both read from PostgreSQL.
  const [detail, setDetail] = useState<DeliveryDetail | null>(null);
  const [attempts, setAttempts] = useState<DeliveryAttempt[] | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadDetail = useCallback(async (deliveryId: string) => {
    setDetailLoading(true);
    setDetailError(null);
    setAttempts(null);

    try {
      const result = await getDeliveryWithAttempts(deliveryId);
      setDetail(result.delivery);
      setAttempts(result.attempts);
    } catch (error) {
      setDetail(null);
      setDetailError(toErrorMessage(error));
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openDetail = (deliveryId: string) => {
    setSelectedId(deliveryId);
    void loadDetail(deliveryId);
  };

  const closeDetail = () => {
    setSelectedId(null);
    setDetail(null);
    setAttempts(null);
    setDetailError(null);
  };

  const projectOptions = useMemo(
    () => projects.map((project) => ({ id: project.id, name: project.name })),
    [projects],
  );

  const resetFilters = () => {
    setStatus("all");
    setPage(1);
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Deliveries"
        description="Every delivery the worker has processed, read straight from PostgreSQL — status, attempt count and attempt history included."
        actions={
          <Button
            variant="secondary"
            size="md"
            onClick={() => void deliveries.refetch()}
            disabled={!projectId || deliveries.loading}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      {projectsError && !projectsLoading && (
        <Card className="mb-3">
          <ErrorState
            title="Projects could not be loaded"
            message={projectsError}
            onRetry={() => window.location.reload()}
          />
        </Card>
      )}

      {!projectsError && !projectsLoading && projects.length === 0 && (
        <Card>
          <EmptyState
            icon={<Truck className="h-5 w-5" />}
            title="No projects yet"
            description="Deliveries belong to a project. Create a project, add an endpoint, then send an event to see real delivery records here."
            action={
              <Link to="/projects">
                <Button variant="primary" size="sm">
                  Create a project
                </Button>
              </Link>
            }
          />
        </Card>
      )}

      {projects.length > 0 && (
        <Card>
          <CardHeader
            title="Delivery history"
            description="Server-side, paginated and filterable. Source: deliveries ⨝ events ⨝ endpoints in PostgreSQL."
            icon={<Truck className="h-3.5 w-3.5" />}
            actions={
              <Badge tone="ok" mono>
                server-side
              </Badge>
            }
          />

          <div className="flex flex-col gap-2 border-b border-line px-4 py-2.5 sm:flex-row sm:items-center">
            <Select
              value={projectId}
              onChange={(event) => {
                setProjectId(event.target.value);
                setPage(1);
              }}
              aria-label="Select project"
              className="h-8 w-full text-[12px] sm:w-[200px]"
            >
              {projectOptions.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </Select>

            <Select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as "all" | DeliveryStatus);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="h-8 w-full text-[12px] sm:w-[150px]"
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>

            {data && (
              <div className="sm:ml-auto">
                <SummaryChips summary={data.summary} />
              </div>
            )}
          </div>

          {deliveries.loading && !data ? (
            <SkeletonTable rows={6} columns={6} />
          ) : deliveries.error && !data ? (
            <ErrorState
              title="Deliveries could not be loaded"
              message={deliveries.error}
              onRetry={() => void deliveries.refetch()}
            />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<Truck className="h-5 w-5" />}
              title={
                status === "all"
                  ? "No deliveries for this project yet"
                  : `No ${status} deliveries for this project`
              }
              description={
                status === "all"
                  ? "Deliveries are created when an event is ingested and the project has at least one active endpoint."
                  : "Try a different status filter to see the project's other deliveries."
              }
              action={
                status === "all" ? (
                  <Link to="/events">
                    <Button variant="primary" size="sm">
                      <Send className="h-3.5 w-3.5" />
                      Open event tester
                    </Button>
                  </Link>
                ) : (
                  <Button variant="secondary" size="sm" onClick={resetFilters}>
                    Reset filters
                  </Button>
                )
              }
            />
          ) : (
            <>
              <TableWrap>
                <THead>
                  <TH>Delivery</TH>
                  <TH>Event</TH>
                  <TH className="hidden lg:table-cell">Endpoint</TH>
                  <TH>Status</TH>
                  <TH className="hidden sm:table-cell">Attempts</TH>
                  <TH className="hidden lg:table-cell">Created</TH>
                  <TH className="hidden lg:table-cell">Updated</TH>
                  <TH />
                </THead>
                <TBody>
                  {rows.map((row) => (
                    <TR key={row.id}>
                      <TD>
                        <code className="font-mono text-[11px] text-ink-2">
                          {row.id.slice(0, 8)}…
                        </code>
                      </TD>
                      <TD className="max-w-[180px]">
                        <code className="block truncate font-mono text-[11.5px] text-ink">
                          {row.event_name}
                        </code>
                        <span className="font-mono text-[10px] text-ink-3">
                          {row.event_id.slice(0, 8)}…
                        </span>
                      </TD>
                      <TD className="hidden max-w-[220px] lg:table-cell">
                        <span
                          className="block truncate font-mono text-[11px] text-ink-2"
                          title={row.endpoint_url}
                        >
                          {truncateMiddle(row.endpoint_url, 38)}
                        </span>
                      </TD>
                      <TD>
                        <DeliveryStatusPill status={row.status} />
                      </TD>
                      <TD className="hidden font-mono text-[11.5px] sm:table-cell">
                        {row.attempt_count}
                      </TD>
                      <TD
                        className="hidden whitespace-nowrap text-[11px] text-ink-3 lg:table-cell"
                        title={formatDateTime(row.created_at)}
                      >
                        {formatRelative(row.created_at)}
                      </TD>
                      <TD
                        className="hidden whitespace-nowrap text-[11px] text-ink-3 lg:table-cell"
                        title={formatDateTime(row.updated_at)}
                      >
                        {formatRelative(row.updated_at)}
                      </TD>
                      <TD className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => openDetail(row.id)}>
                          Details
                        </Button>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </TableWrap>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5">
                <p className="text-[11px] text-ink-3">
                  Page {data?.page ?? page} of {totalPages} ·{" "}
                  {formatNumber(data?.total ?? 0)} matching deliveries · {PAGE_SIZE} per page
                </p>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={deliveries.loading || page <= 1}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={deliveries.loading || page >= totalPages}
                    onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </Card>
      )}

      <Modal
        open={Boolean(selectedId)}
        onClose={closeDetail}
        title="Delivery details"
        description="Read from PostgreSQL: the delivery row plus every attempt recorded for it."
        size="lg"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => selectedId && void loadDetail(selectedId)}
              disabled={detailLoading}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reload
            </Button>
            <Button variant="secondary" onClick={closeDetail}>
              Close
            </Button>
          </>
        }
      >
        {detailLoading && !detail ? (
          <SkeletonTable rows={4} columns={2} />
        ) : detailError ? (
          <ErrorState
            title="Delivery could not be loaded"
            message={detailError}
            onRetry={() => selectedId && void loadDetail(selectedId)}
          />
        ) : detail ? (
          <div className="space-y-4">
            <div className="divide-y divide-line/60">
              <DetailRow label="Delivery ID">
                <span className="flex items-center gap-1">
                  <code className="break-all font-mono text-[11.5px]">{detail.id}</code>
                  <CopyButton value={detail.id} size="icon" />
                </span>
              </DetailRow>
              <DetailRow label="Status">
                <div className="flex flex-wrap items-center gap-2">
                  <DeliveryStatusPill status={detail.status} />
                  <span className="font-mono text-[11px] text-ink-3">
                    attempt_count {detail.attempt_count} · history {attempts?.length ?? 0}
                  </span>
                </div>
              </DetailRow>
              <DetailRow label="Event">
                <code className="font-mono text-[11.5px] text-ink">{detail.event_name}</code>
                <p className="mt-0.5 flex items-center gap-1 font-mono text-[10.5px] text-ink-3">
                  {detail.event_id}
                  <CopyButton value={detail.event_id} size="icon" />
                </p>
              </DetailRow>
              <DetailRow label="Project">{detail.project_name}</DetailRow>
              <DetailRow label="Endpoint">
                <a
                  href={detail.endpoint_url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 break-all font-mono text-[11.5px] text-info hover:underline"
                >
                  {detail.endpoint_url}
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </DetailRow>
              <DetailRow label="Published">
                {detail.published_at ? formatDateTime(detail.published_at) : "not published to the queue"}
              </DetailRow>
              <DetailRow label="Created">{formatDateTime(detail.created_at)}</DetailRow>
              <DetailRow label="Updated">{formatDateTime(detail.updated_at)}</DetailRow>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h4 className="text-[12px] font-semibold text-ink">
                  Attempt history ({attempts?.length ?? 0})
                </h4>
                <span className="font-mono text-[10.5px] text-ink-3">delivery_attempts</span>
              </div>

              {attempts === null ? (
                <SkeletonTable rows={2} columns={2} />
              ) : attempts.length === 0 ? (
                <div className="rounded-lg border border-line bg-surface-2/60 px-3 py-3 text-[11.5px] leading-relaxed text-ink-3">
                  No attempts recorded yet. The worker creates an attempt row when it starts
                  delivering this webhook.
                </div>
              ) : (
                <div className="space-y-2">
                  {attempts.map((attempt) => (
                    <AttemptRow key={attempt.id} attempt={attempt} />
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-line bg-[#080a0f] p-3">
              <p className="text-[10.5px] uppercase tracking-[0.08em] text-ink-3">
                Event payload
              </p>
              <pre className="mt-1.5 max-h-[200px] overflow-auto font-mono text-[11px] leading-relaxed text-ink-2">
                {JSON.stringify(detail.payload, null, 2)}
              </pre>
            </div>

            <div className="rounded-lg border border-line bg-surface-2/60 p-3">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-3" />
                <p className="text-[11.5px] leading-relaxed text-ink-3">
                  Status is read from the <code className="font-mono">deliveries</code> table, not
                  from BullMQ. A delivery becomes <code className="font-mono">failed</code> only
                  once the worker has exhausted its retries or hit a non-retryable response.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <CardBody>
            <p className="text-[12px] text-ink-3">Nothing selected.</p>
          </CardBody>
        )}
      </Modal>
    </div>
  );
}
