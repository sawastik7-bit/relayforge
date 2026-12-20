import { http } from "./client";
import type {
  DeliveryAttempt,
  DeliveryDetail,
  DeliveryListPage,
  DeliveryStatus,
} from "@/types/api";

/**
 * Delivery observability reads.
 *
 * All three endpoints are authenticated with the user JWT (the shared `http`
 * client adds it) and every number comes from PostgreSQL — the backend reads
 * `deliveries` / `delivery_attempts`, never BullMQ job state.
 */

export interface ListDeliveriesParams {
  projectId: string;
  /** 1-based. */
  page?: number;
  limit?: number;
  /** Omit (or "all") for no status filter. */
  status?: DeliveryStatus | "all";
}

function encodeProjectId(projectId: string): string {
  return encodeURIComponent(projectId);
}

/** GET /relayforge/projects/:projectId/deliveries */
export async function listProjectDeliveries(
  params: ListDeliveriesParams,
): Promise<DeliveryListPage> {
  const query: Record<string, string> = {};

  if (params.page) query.page = String(params.page);
  if (params.limit) query.limit = String(params.limit);
  if (params.status && params.status !== "all") query.status = params.status;

  const response = await http.get<DeliveryListPage & { success: boolean }>(
    `/projects/${encodeProjectId(params.projectId)}/deliveries`,
    { params: query },
  );

  const body = response.data;

  return {
    count: body.count ?? 0,
    total: body.total ?? 0,
    page: body.page ?? 1,
    limit: body.limit ?? params.limit ?? 20,
    totalPages: body.totalPages ?? 1,
    summary: body.summary ?? {
      pending: 0,
      processing: 0,
      success: 0,
      failed: 0,
      total: 0,
    },
    data: Array.isArray(body.data) ? body.data : [],
  };
}

/** GET /relayforge/deliveries/:deliveryId */
export async function getDelivery(deliveryId: string): Promise<DeliveryDetail> {
  const response = await http.get<{ success: boolean; data: DeliveryDetail }>(
    `/deliveries/${encodeURIComponent(deliveryId)}`,
  );

  return response.data.data;
}

/** GET /relayforge/deliveries/:deliveryId/attempts */
export async function listDeliveryAttempts(deliveryId: string): Promise<DeliveryAttempt[]> {
  const response = await http.get<{
    success: boolean;
    count: number;
    data: DeliveryAttempt[];
  }>(`/deliveries/${encodeURIComponent(deliveryId)}/attempts`);

  return Array.isArray(response.data.data) ? response.data.data : [];
}

/**
 * Every delivery read the UI performs, in one call.
 * Used by the detail drawer so the delivery and its attempts are always
 * consistent with each other.
 */
export async function getDeliveryWithAttempts(
  deliveryId: string,
): Promise<{ delivery: DeliveryDetail; attempts: DeliveryAttempt[] }> {
  const [delivery, attempts] = await Promise.all([
    getDelivery(deliveryId),
    listDeliveryAttempts(deliveryId),
  ]);

  return { delivery, attempts };
}
