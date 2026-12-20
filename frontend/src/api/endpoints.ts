import { requestData } from "./client";
import type { CreateEndpointInput, WebhookEndpoint } from "@/types/api";

/** GET /relayforge/projects/:projectId/endpoints */
export async function listEndpoints(projectId: string): Promise<WebhookEndpoint[]> {
  const data = await requestData<WebhookEndpoint[] | null>({
    url: `/projects/${projectId}/endpoints`,
    method: "GET",
  });
  return Array.isArray(data) ? data : [];
}

/** POST /relayforge/projects/:projectId/endpoints */
export async function createEndpoint(
  projectId: string,
  input: CreateEndpointInput,
): Promise<WebhookEndpoint> {
  return requestData<WebhookEndpoint>({
    url: `/projects/${projectId}/endpoints`,
    method: "POST",
    data: { url: input.url.trim() },
  });
}

/** DELETE /relayforge/endpoints/:endpointId */
export async function deleteEndpoint(endpointId: string): Promise<void> {
  await requestData<unknown>({ url: `/endpoints/${endpointId}`, method: "DELETE" });
}
