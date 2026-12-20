import axios from "axios";
import { API_BASE_URL, API_PREFIX } from "./client";
import type { CreateEventInput, CreateEventResult } from "@/types/api";

/**
 * Event ingestion is authenticated with a PROJECT API KEY, not the user JWT.
 *
 * That is a different credential on a different middleware in the backend
 * (authenticateApiKey), so it gets its own Axios instance with no JWT
 * interceptor — otherwise the user's JWT would overwrite the API key.
 */
const ingestionClient = axios.create({
  baseURL: `${API_BASE_URL}${API_PREFIX}`,
  headers: { "Content-Type": "application/json" },
  timeout: 25_000,
});

export class EventIngestionError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null) {
    super(message);
    this.name = "EventIngestionError";
    this.status = status;
  }
}

/** POST /relayforge/events */
export async function createEvent(
  apiKey: string,
  input: CreateEventInput,
): Promise<CreateEventResult> {
  try {
    const response = await ingestionClient.post<{ data: CreateEventResult }>(
      "/events",
      { event_name: input.event_name.trim(), payload: input.payload },
      { headers: { Authorization: `Bearer ${apiKey.trim()}` } },
    );
    return response.data.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status ?? null;
      const body = error.response?.data as { message?: unknown } | undefined;
      const message =
        body && typeof body.message === "string"
          ? body.message
          : status
            ? `Event rejected with HTTP ${status}`
            : "Could not reach the ingestion API";
      throw new EventIngestionError(message, status);
    }
    throw new EventIngestionError("Unexpected ingestion error", null);
  }
}
