import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Eye, EyeOff, KeyRound, Plus, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { createApiKey } from "@/api/apiKeys";
import { toErrorMessage } from "@/api/client";
import { readProjectKeys, writeProjectKeys, type ProjectKeyMap } from "@/api/tokenStore";
import { formatRelative } from "@/utils/format";
import type { Project, ProjectApiKey } from "@/types/api";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import { Badge } from "@/components/ui/Badge";
import { Field, Input } from "@/components/ui/Input";
import { EmptyState, UnavailableState } from "@/components/ui/States";
import { TBody, TD, TH, THead, TR, TableWrap } from "@/components/ui/Table";

// Mirrors the backend: key name 1–100 characters.
const keySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Key name is required")
    .max(100, "Key name must be at most 100 characters"),
});

type KeyValues = z.infer<typeof keySchema>;

function maskKey(value: string): string {
  if (value.length <= 12) return "••••";
  return `${value.slice(0, 8)}…${value.slice(-4)}`;
}

export function ApiKeysPanel({ project }: { project: Project }) {
  const [created, setCreated] = useState<ProjectApiKey | null>(null);
  const [revealNew, setRevealNew] = useState(true);
  const [serverError, setServerError] = useState<string | null>(null);
  const [sessionKeys, setSessionKeys] = useState<ProjectKeyMap>(() => readProjectKeys());

  const projectKeys = useMemo(() => {
    const entry = sessionKeys[project.id];
    return entry ? [{ id: project.id, ...entry }] : [];
  }, [sessionKeys, project.id]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<KeyValues>({
    resolver: zodResolver(keySchema),
    defaultValues: { name: "" },
  });

  const onSubmit = async (values: KeyValues) => {
    setServerError(null);
    try {
      const key = await createApiKey(project.id, { name: values.name });
      setCreated(key);
      setRevealNew(true);

      // Keep it for this browser session so the event tester can use it.
      const next: ProjectKeyMap = {
        ...readProjectKeys(),
        [project.id]: { apiKey: key.apiKey, name: key.name, createdAt: key.created_at },
      };
      writeProjectKeys(next);
      setSessionKeys(next);

      reset({ name: "" });
      toast.success("API key created — copy it now");
    } catch (error) {
      setServerError(toErrorMessage(error));
    }
  };

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader
          title="Project API keys"
          description="API keys authenticate event ingestion for this project only."
          icon={<KeyRound className="h-3.5 w-3.5" />}
          actions={
            <Badge tone="brand" mono>
              POST /projects/:id/api-keys
            </Badge>
          }
        />
        <div className="p-4 sm:p-5">
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field
              label="Key name"
              htmlFor="api-key-name"
              error={errors.name?.message}
              className="flex-1"
              hint="e.g. production-server"
            >
              <Input
                id="api-key-name"
                placeholder="production-server"
                invalid={Boolean(errors.name)}
                {...register("name")}
              />
            </Field>
            <Button type="submit" variant="primary" loading={isSubmitting} className="sm:w-auto">
              <Plus className="h-3.5 w-3.5" />
              Generate key
            </Button>
          </form>

          {serverError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-lg border border-danger/25 bg-danger/10 px-3 py-2.5 text-[12px] leading-relaxed text-danger"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          {created && (
            <div className="mt-4 rounded-xl border border-warn/30 bg-warn/[0.06] p-3.5">
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-medium text-ink">
                    Copy this key now — it is shown once
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-3">
                    The backend stores only a SHA-256 hash, so it cannot be displayed again. It is
                    kept in this tab’s session storage for the event tester.
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2 rounded-lg border border-line bg-[#080a0f] px-2.5 py-2">
                <code className="min-w-0 flex-1 break-all font-mono text-[11.5px] text-ink">
                  {revealNew ? created.apiKey : maskKey(created.apiKey)}
                </code>
                <button
                  type="button"
                  onClick={() => setRevealNew((value) => !value)}
                  className="text-ink-3 transition-colors hover:text-ink"
                  aria-label={revealNew ? "Hide key" : "Reveal key"}
                >
                  {revealNew ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
                <CopyButton value={created.apiKey} label="Copy key" />
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-3">
                <span>name: {created.name}</span>
                <span>created: {formatRelative(created.created_at)}</span>
                <span>id: {created.id.slice(0, 8)}…</span>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-line">
          <div className="flex items-center justify-between px-4 py-2.5 sm:px-5">
            <h3 className="text-[12px] font-semibold text-ink-2">Keys created in this session</h3>
            <Badge tone="warn" mono>
              session storage
            </Badge>
          </div>
          {projectKeys.length === 0 ? (
            <EmptyState
              title="No keys created in this tab"
              description="Keys are not listed by the API. Generate one above, or paste an existing key in the event tester."
              className="py-8"
            />
          ) : (
            <TableWrap>
              <THead>
                <TH>Name</TH>
                <TH>Key</TH>
                <TH className="hidden sm:table-cell">Created</TH>
              </THead>
              <TBody>
                {projectKeys.map((key) => (
                  <TR key={key.id}>
                    <TD className="text-ink-2">{key.name}</TD>
                    <TD>
                      <div className="flex items-center gap-1">
                        <code className="font-mono text-[11px] text-ink-2">
                          {maskKey(key.apiKey)}
                        </code>
                        <CopyButton value={key.apiKey} size="icon" />
                      </div>
                    </TD>
                    <TD className="hidden text-[11.5px] text-ink-3 sm:table-cell">
                      {formatRelative(key.createdAt)}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </TableWrap>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Key inventory and revocation"
          description="Not exposed by the RelayForge API today."
          icon={<KeyRound className="h-3.5 w-3.5" />}
        />
        <UnavailableState
          title="No list, no revoke"
          description={
            <>
              The only key route is <code className="font-mono text-[11px]">POST
              /relayforge/projects/:projectId/api-keys</code>. There is no GET to list keys and no
              DELETE/PATCH to revoke one, so this console never fabricates a key inventory or a
              “revoked” state. Keys generated here are tracked locally in session storage only.
            </>
          }
          requirement="GET /relayforge/projects/:projectId/api-keys and DELETE /relayforge/projects/:projectId/api-keys/:keyId"
        />
      </Card>
    </div>
  );
}
