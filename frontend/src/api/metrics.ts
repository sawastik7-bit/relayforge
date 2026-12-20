import { API_BASE_URL } from "./client";
import {
  histogramAverage,
  histogramBuckets,
  parsePrometheusText,
  percentileFromBuckets,
  samplesByName,
  sumCounter,
  type MetricSample,
} from "@/utils/prometheus";

/**
 * The backend exposes Prometheus TEXT at `/metrics` (no JSON, no auth).
 * `cors()` is registered before the router, so the browser can read it.
 */
const METRICS_URL = `${API_BASE_URL}/metrics`;

/**
 * The worker exposes its own registry on port 9464 and now sends CORS headers
 * (see startWorkerMetricsServer in the backend), so the browser can read it
 * directly. VITE_WORKER_METRICS_URL overrides the derived default — useful
 * when the worker is not reachable on the same host/port.
 */
const WORKER_METRICS_URL: string =
  import.meta.env.VITE_WORKER_METRICS_URL ??
  (() => {
    try {
      const api = new URL(API_BASE_URL);
      const protocol = api.protocol === "https:" ? "https:" : "http:";
      return `${protocol}//${api.hostname}:9464/metrics`;
    } catch {
      return "http://localhost:9464/metrics";
    }
  })();

export interface RouteStat {
  route: string;
  method: string;
  requests: number;
}

export interface StatusStat {
  statusClass: string;
  requests: number;
}

export interface DeliveryMetrics {
  attemptsSuccess: number;
  attemptsFailure: number;
  deliveriesSuccess: number;
  deliveriesFailed: number;
  retries: number;
  avgDurationMs: number | null;
  p95DurationMs: number | null;
  /**
   * True when the registry actually reports delivery activity (any counter
   * above zero). A registry that never incremented these counters can only
   * ever print zeros, and rendering those as "0 deliveries" would be a lie:
   * the UI shows "not measured" instead.
   */
  observed: boolean;
}

export interface ApiProcessMetrics {
  totalRequests: number;
  errorRequests: number;
  routes: RouteStat[];
  statuses: StatusStat[];
  avgRequestMs: number | null;
  p95RequestMs: number | null;
  /** Delivery counters registered in the API process (see note in the UI). */
  delivery: DeliveryMetrics;
  fetchedAt: string;
  raw: string;
  samples: MetricSample[];
}

export class MetricsUnavailableError extends Error {
  readonly kind: "network" | "cors" | "http" | "empty";
  readonly url: string;

  constructor(kind: MetricsUnavailableError["kind"], message: string, url: string) {
    super(message);
    this.name = "MetricsUnavailableError";
    this.kind = kind;
    this.url = url;
  }
}

async function fetchMetricsText(url: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(url, { headers: { Accept: "text/plain" } });
  } catch {
    // A blocked cross-origin read surfaces as an opaque TypeError with no
    // status — that is almost always CORS, not a dead server.
    throw new MetricsUnavailableError(
      "cors",
      `The browser could not read ${url}. The endpoint is either down or missing CORS headers.`,
      url,
    );
  }

  if (!response.ok) {
    throw new MetricsUnavailableError(
      "http",
      `${url} responded with HTTP ${response.status}.`,
      url,
    );
  }

  const text = await response.text();
  if (!text.trim()) {
    throw new MetricsUnavailableError("empty", `${url} returned an empty body.`, url);
  }
  return text;
}

function buildDeliveryMetrics(samples: MetricSample[]): DeliveryMetrics {
  const metrics = buildDeliveryCounters(samples);

  return {
    ...metrics,
    observed:
      metrics.attemptsSuccess +
        metrics.attemptsFailure +
        metrics.deliveriesSuccess +
        metrics.deliveriesFailed +
        metrics.retries >
      0,
  };
}

function buildDeliveryCounters(
  samples: MetricSample[],
): Omit<DeliveryMetrics, "observed"> {
  return {
    attemptsSuccess: sumCounter(samples, "relayforge_delivery_attempts_total", {
      key: "outcome",
      value: "success",
    }),
    attemptsFailure: sumCounter(samples, "relayforge_delivery_attempts_total", {
      key: "outcome",
      value: "failure",
    }),
    deliveriesSuccess: sumCounter(samples, "relayforge_deliveries_total", {
      key: "status",
      value: "success",
    }),
    deliveriesFailed: sumCounter(samples, "relayforge_deliveries_total", {
      key: "status",
      value: "failed",
    }),
    retries: sumCounter(samples, "relayforge_delivery_retries_total"),
    avgDurationMs: (() => {
      const avg = histogramAverage(samples, "relayforge_delivery_duration_seconds");
      return avg === null ? null : avg * 1000;
    })(),
    p95DurationMs: (() => {
      const buckets = histogramBuckets(samples, "relayforge_delivery_duration_seconds");
      const p95 = percentileFromBuckets(buckets, 0.95);
      return p95 === null ? null : p95 * 1000;
    })(),
  };
}

function buildApiProcessMetrics(text: string): ApiProcessMetrics {
  const samples = parsePrometheusText(text);

  const routeMap = new Map<string, RouteStat>();
  const statusMap = new Map<string, number>();
  let totalRequests = 0;
  let errorRequests = 0;

  for (const sample of samplesByName(samples, "relayforge_http_requests_total")) {
    const route = sample.labels.route ?? "unmatched";
    const method = sample.labels.method ?? "GET";
    const statusCode = Number(sample.labels.status_code ?? "0");

    totalRequests += sample.value;
    if (statusCode >= 500 || statusCode === 0) errorRequests += sample.value;

    const key = `${method} ${route}`;
    const existing = routeMap.get(key);
    routeMap.set(key, {
      route,
      method,
      requests: (existing?.requests ?? 0) + sample.value,
    });

    const statusClass = `${Math.floor(statusCode / 100)}xx`;
    statusMap.set(statusClass, (statusMap.get(statusClass) ?? 0) + sample.value);
  }

  const durationBuckets = histogramBuckets(samples, "relayforge_http_request_duration_seconds");
  const avgSeconds = histogramAverage(samples, "relayforge_http_request_duration_seconds");
  const p95Seconds = percentileFromBuckets(durationBuckets, 0.95);

  return {
    totalRequests,
    errorRequests,
    routes: [...routeMap.values()].sort((a, b) => b.requests - a.requests),
    statuses: [...statusMap.entries()]
      .map(([statusClass, requests]) => ({ statusClass, requests }))
      .sort((a, b) => a.statusClass.localeCompare(b.statusClass)),
    avgRequestMs: avgSeconds === null ? null : avgSeconds * 1000,
    p95RequestMs: p95Seconds === null ? null : p95Seconds * 1000,
    delivery: buildDeliveryMetrics(samples),
    fetchedAt: new Date().toISOString(),
    raw: text,
    samples,
  };
}

/** API-process metrics (always available: no auth, CORS enabled). */
export async function fetchApiProcessMetrics(): Promise<ApiProcessMetrics> {
  const text = await fetchMetricsText(METRICS_URL);
  return buildApiProcessMetrics(text);
}

export interface WorkerMetricsResult {
  available: boolean;
  url: string;
  delivery: DeliveryMetrics | null;
  reason: string | null;
}

/**
 * The BullMQ worker runs in its own process with its own prom-client registry on
 * port 9464. It sends no CORS headers, so a browser read normally fails. We try
 * only when VITE_WORKER_METRICS_URL is configured, and surface the reason when
 * it does not work instead of pretending the numbers are zero.
 */
export async function fetchWorkerMetrics(): Promise<WorkerMetricsResult> {
  try {
    const text = await fetchMetricsText(WORKER_METRICS_URL);
    const samples = parsePrometheusText(text);
    return {
      available: true,
      url: WORKER_METRICS_URL,
      delivery: buildDeliveryMetrics(samples),
      reason: null,
    };
  } catch (error) {
    const message =
      error instanceof MetricsUnavailableError
        ? error.message
        : "Worker metrics could not be read from this browser.";
    return { available: false, url: WORKER_METRICS_URL, delivery: null, reason: message };
  }
}
