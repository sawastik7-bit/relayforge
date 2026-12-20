import { requestData } from "./client";
import type { CreateApiKeyInput, ProjectApiKey } from "@/types/api";

/**
 * POST /relayforge/projects/:projectId/api-keys
 *
 * The only API-key operation the backend exposes. There is no list endpoint and
 * no revoke endpoint, so this client deliberately offers nothing else.
 */
export async function createApiKey(
  projectId: string,
  input: CreateApiKeyInput,
): Promise<ProjectApiKey> {
  return requestData<ProjectApiKey>({
    url: `/projects/${projectId}/api-keys`,
    method: "POST",
    data: { name: input.name.trim() },
  });
}
