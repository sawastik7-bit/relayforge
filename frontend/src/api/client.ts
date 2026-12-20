import axios, { AxiosError, type AxiosInstance, type AxiosRequestConfig } from "axios";
import { clearToken, getToken } from "./tokenStore";

export const API_BASE_URL: string = (
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:5000"
).replace(/\/+$/, "");

/** Extra path segment mounted by the backend for every application route. */
export const API_PREFIX = "/relayforge";

/** Normalised failure so the UI never has to inspect Axios internals. */
export class ApiError extends Error {
  readonly status: number | null;
  readonly payload: unknown;

  constructor(message: string, status: number | null, payload?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/** Called by the auth provider so a 401 anywhere logs the session out. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export const http: AxiosInstance = axios.create({
  baseURL: `${API_BASE_URL}${API_PREFIX}`,
  headers: { "Content-Type": "application/json" },
  timeout: 20_000,
});

http.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (!axios.isAxiosError(error)) {
      return Promise.reject(new ApiError("Unexpected client error", null));
    }

    const axiosError = error as AxiosError<{ message?: unknown }>;
    const status = axiosError.response?.status ?? null;
    const body = axiosError.response?.data;

    let message = "Request failed";
    if (body && typeof body === "object" && "message" in body) {
      const candidate = (body as { message?: unknown }).message;
      if (typeof candidate === "string" && candidate.trim()) message = candidate;
    } else if (axiosError.code === "ECONNABORTED") {
      message = "The request timed out. Is the RelayForge API running?";
    } else if (!axiosError.response) {
      message = `Cannot reach the RelayForge API at ${API_BASE_URL}. Check that it is running and that CORS allows this origin.`;
    }

    // A 401 from the login endpoint is a credential failure, not a dead session.
    const isAuthAttempt = (axiosError.config?.url ?? "").includes("/auth/");
    if (status === 401 && !isAuthAttempt) {
      clearToken();
      unauthorizedHandler?.();
    }

    return Promise.reject(new ApiError(message, status, body));
  },
);

/** Extract a human readable message from anything thrown inside the app. */
export function toErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong";
}

/**
 * Unwrap an `{ success, data }` envelope, tolerating payloads that are not
 * shaped that way so a backend change degrades instead of crashing.
 */
export async function requestData<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await http.request<{ success?: boolean; data?: T }>(config);
  const body = response.data;
  if (body && typeof body === "object" && "data" in body) {
    return body.data as T;
  }
  return body as unknown as T;
}
