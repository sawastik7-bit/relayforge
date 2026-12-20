import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Eye, EyeOff, Globe, Plus, Search, Trash2, Webhook } from "lucide-react";
import { toast } from "sonner";
import { createEndpoint, deleteEndpoint } from "@/api/endpoints";
import { toErrorMessage } from "@/api/client";
import type { WebhookEndpoint } from "@/types/api";
import { formatDateTime, formatRelative } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge, ActivePill } from "@/components/ui/Badge";
import { CopyButton } from "@/components/ui/CopyButton";
import { Field, Input } from "@/components/ui/Input";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, SkeletonTable } from "@/components/ui/States";
import { TBody, TD, TH, THead, TR, TableWrap } from "@/components/ui/Table";

// Mirrors the backend: URL must parse and use http/https.
const endpointSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "Endpoint URL is required")
    .refine((value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    }, "Enter a valid http(s) URL"),
});

type EndpointValues = z.infer<typeof endpointSchema>;

function AddEndpointDialog({
  open,
  projectId,
  onClose,
  onCreated,
}: {
  open: boolean;
  projectId: string;
  onClose: () => void;
  onCreated: (endpoint: WebhookEndpoint) => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EndpointValues>({
    resolver: zodResolver(endpointSchema),
    defaultValues: { url: "" },
  });

  const onSubmit = async (values: EndpointValues) => {
    setServerError(null);
    try {
      const endpoint = await createEndpoint(projectId, { url: values.url });
      onCreated(endpoint);
      toast.success("Endpoint added");
      reset({ url: "" });
      onClose();
    } catch (error) {
      setServerError(toErrorMessage(error));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add webhook endpoint"
      description="Events in this project fan out to every active endpoint. Private and loopback addresses may be rejected by the delivery guard."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSubmit(onSubmit)} loading={isSubmitting}>
            Add endpoint
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger/10 px-3 py-2.5 text-[12px] leading-relaxed text-danger"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <Field
          label="Endpoint URL"
          htmlFor="endpoint-url"
          hint="http or https"
          error={errors.url?.message}
          required
        >
          <Input
            id="endpoint-url"
            mono
            placeholder="https://api.yourapp.com/webhooks/relayforge"
            invalid={Boolean(errors.url)}
            {...register("url")}
          />
        </Field>
      </form>
    </Modal>
  );
}

function EndpointSecret({ secret }: { secret: string }) {
  const [revealed, setRevealed] = useState(false);
  if (!secret) return <span className="text-[11.5px] text-ink-3">—</span>;

  return (
    <span className="inline-flex items-center gap-1.5">
      <code className="max-w-[150px] truncate font-mono text-[11px] text-ink-2">
        {revealed ? secret : "••••••••••••"}
      </code>
      <button
        type="button"
        onClick={() => setRevealed((value) => !value)}
        className="text-ink-3 transition-colors hover:text-ink"
        aria-label={revealed ? "Hide signing secret" : "Reveal signing secret"}
      >
        {revealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
      </button>
      {revealed && <CopyButton value={secret} size="icon" />}
    </span>
  );
}

export function EndpointsPanel({
  projectId,
  endpoints,
  loading,
  error,
  onRefresh,
  onCreated,
  onDeleted,
}: {
  projectId: string;
  endpoints: WebhookEndpoint[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onCreated: (endpoint: WebhookEndpoint) => void;
  onDeleted: (endpointId: string) => void;
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<WebhookEndpoint | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return endpoints.filter((endpoint) => {
      const matchesTerm = !term || endpoint.url.toLowerCase().includes(term);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" ? endpoint.is_active : !endpoint.is_active);
      return matchesTerm && matchesStatus;
    });
  }, [endpoints, query, statusFilter]);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteEndpoint(pendingDelete.id);
      onDeleted(pendingDelete.id);
      toast.success("Endpoint deleted");
      setPendingDelete(null);
    } catch (deleteError) {
      toast.error(toErrorMessage(deleteError));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Webhook endpoints"
        description="Every active endpoint receives a copy of each event in this project."
        icon={<Webhook className="h-3.5 w-3.5" />}
        actions={
          <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add endpoint
          </Button>
        }
      />

      <div className="flex flex-col gap-2 border-b border-line px-4 py-2.5 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-[260px]">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter by URL"
            aria-label="Filter endpoints by URL"
            className="h-8 pl-8 text-[12px]"
          />
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-line bg-[#0a0c11] p-0.5">
          {(["all", "active", "inactive"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatusFilter(value)}
              aria-pressed={statusFilter === value}
              className={`rounded-md px-2 py-1 text-[11px] capitalize transition-colors ${
                statusFilter === value
                  ? "bg-white/[0.07] text-ink"
                  : "text-ink-3 hover:text-ink-2"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
        <span className="ml-auto text-[11px] text-ink-3">
          {filtered.length} of {endpoints.length}
        </span>
      </div>

      {loading && endpoints.length === 0 ? (
        <SkeletonTable rows={3} columns={4} />
      ) : error ? (
        <ErrorState title="Could not load endpoints" message={error} onRetry={onRefresh} />
      ) : endpoints.length === 0 ? (
        <EmptyState
          icon={<Globe className="h-5 w-5" />}
          title="No endpoints yet"
          description="Add an HTTPS receiver. Events sent to this project will be delivered to it with retries."
          action={
            <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add endpoint
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No endpoints match"
          description="Adjust the filter or search term."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery("");
                setStatusFilter("all");
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <TableWrap>
          <THead>
            <TH>URL</TH>
            <TH>Status</TH>
            <TH className="hidden md:table-cell">Signing secret</TH>
            <TH className="hidden sm:table-cell">Created</TH>
            <TH className="text-right">Actions</TH>
          </THead>
          <TBody>
            {filtered.map((endpoint) => (
              <TR key={endpoint.id}>
                <TD className="max-w-[320px]">
                  <div className="flex min-w-0 items-center gap-1">
                    <code
                      className="truncate font-mono text-[11.5px] text-ink-2"
                      title={endpoint.url}
                    >
                      {endpoint.url}
                    </code>
                    <CopyButton value={endpoint.url} size="icon" />
                  </div>
                  <p className="mt-0.5 font-mono text-[10px] text-ink-3">{endpoint.id}</p>
                </TD>
                <TD>
                  <ActivePill active={endpoint.is_active} />
                </TD>
                <TD className="hidden md:table-cell">
                  <EndpointSecret secret={endpoint.secret ?? ""} />
                </TD>
                <TD
                  className="hidden whitespace-nowrap text-[11.5px] text-ink-3 sm:table-cell"
                  title={formatDateTime(endpoint.created_at)}
                >
                  {formatRelative(endpoint.created_at)}
                </TD>
                <TD className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setPendingDelete(endpoint)}
                    aria-label={`Delete endpoint ${endpoint.url}`}
                    className="hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </TD>
              </TR>
            ))}
          </TBody>
        </TableWrap>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2.5">
        <Badge tone="neutral">toggle &amp; edit need backend support</Badge>
        <p className="text-[11px] text-ink-3">
          The API supports creating and deleting endpoints only — there is no update or
          activate/deactivate route, so no control is shown for them.
        </p>
      </div>

      <AddEndpointDialog
        open={addOpen}
        projectId={projectId}
        onClose={() => setAddOpen(false)}
        onCreated={onCreated}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete endpoint?"
        description={
          <>
            <code className="font-mono text-[11.5px] text-ink-2">{pendingDelete?.url}</code> will
            stop receiving events immediately. Delivery history for this endpoint remains in the
            database.
          </>
        }
        confirmLabel="Delete endpoint"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => setPendingDelete(null)}
      />
    </Card>
  );
}
