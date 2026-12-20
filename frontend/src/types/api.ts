/**
 * Wire types for the RelayForge API.
 *
 * Every shape below was verified against the running backend
 * (src/controllers + src/services). Nothing here is invented: fields that the
 * API does not return simply do not exist in these types.
 */

export interface ApiSuccessEnvelope<T> {
  success: true;
  message?: string;
  count?: number;
  data: T;
}

export interface ApiErrorEnvelope {
  success: false;
  message: string;
}

/** Returned by POST /relayforge/auth/login */
export interface AuthPayload {
  user: User;
  token: string;
}

/** Returned by POST /relayforge/auth/register — note: no token. */
export interface RegisterPayload {
  user: User;
}

/** GET /relayforge/users/me */
export interface User {
  id: string;
  name: string;
  email: string;
  /** Only present on /users/me */
  created_at?: string;
}

/** GET/POST/PUT /relayforge/projects */
export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

/** GET /relayforge/projects/:projectId/endpoints */
export interface WebhookEndpoint {
  id: string;
  project_id: string;
  url: string;
  /** Nullable in the schema. Never reconstruct or fake this value. */
  secret: string | null;
  is_active: boolean;
  created_at: string;
}

/** POST /relayforge/projects/:projectId/api-keys — secret is returned once. */
export interface ProjectApiKey {
  id: string;
  project_id: string;
  name: string;
  is_active: boolean;
  created_at: string;
  /** The only time the plaintext key is ever available. */
  apiKey: string;
}

export type DeliveryStatus = "pending" | "processing" | "failed" | "success";

/** Deliveries as returned inside the POST /relayforge/events response. */
export interface Delivery {
  id: string;
  event_id: string;
  endpoint_id: string;
  status: DeliveryStatus;
  attempt_count: number;
  created_at: string;
  updated_at: string;
  published_at?: string | null;
}

export interface EventRecord {
  id: string;
  project_id: string;
  event_name: string;
  payload: Record<string, unknown>;
  created_at: string;
}

/** POST /relayforge/events (authenticated with a project API key) */
export interface CreateEventResult {
  event: EventRecord;
  deliveries: Delivery[];
}

/** GET /relayforge/projects/:projectId/deliveries — one row. */
export interface DeliveryListItem {
  id: string;
  event_id: string;
  endpoint_id: string;
  project_id: string;
  event_name: string;
  endpoint_url: string;
  status: DeliveryStatus;
  attempt_count: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

/** GET /relayforge/deliveries/:deliveryId — adds project + event payload. */
export interface DeliveryDetail extends DeliveryListItem {
  project_name: string;
  payload: Record<string, unknown>;
}

/** Per-status counts for a whole project, computed by PostgreSQL. */
export interface DeliveryStatusCounts {
  pending: number;
  processing: number;
  success: number;
  failed: number;
  total: number;
}

/** Envelope returned by the paginated delivery list. */
export interface DeliveryListPage {
  count: number;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  summary: DeliveryStatusCounts;
  data: DeliveryListItem[];
}

/** GET /relayforge/deliveries/:deliveryId/attempts — one row of the history. */
export interface DeliveryAttempt {
  id: string;
  delivery_id: string;
  attempt_number: number;
  status: "in_progress" | "success" | "failed";
  http_status_code: number | null;
  response_body: string | null;
  /** True when the stored body exceeded the API's excerpt limit. */
  response_body_truncated: boolean;
  error_message: string | null;
  duration_ms: number | null;
  started_at: string;
  completed_at: string | null;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface CreateProjectInput {
  name: string;
  description?: string | null;
}

export interface CreateEndpointInput {
  url: string;
}

export interface CreateApiKeyInput {
  name: string;
}

export interface CreateEventInput {
  event_name: string;
  payload: Record<string, unknown>;
}
