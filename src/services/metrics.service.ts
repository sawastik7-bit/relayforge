
import { createServer } from "node:http";
import {
    Registry,
    Counter,
    Histogram,
} from "prom-client";

export const metricsRegistry = new Registry();

metricsRegistry.setDefaultLabels({
    service: process.env.SERVICE_NAME ?? "relayforge",
});

// HTTP metrics
export const httpRequestsTotal = new Counter({
    name: "relayforge_http_requests_total",
    help: "Total HTTP requests received",
    labelNames: ["method", "route", "status_code"] as const,
    registers: [metricsRegistry],
});

export const httpRequestDuration = new Histogram({
    name: "relayforge_http_request_duration_seconds",
    help: "HTTP request duration in seconds",
    labelNames: ["method", "route"] as const,
    buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
    registers: [metricsRegistry],
});

// Delivery metrics
export const deliveryAttemptsTotal = new Counter({
    name: "relayforge_delivery_attempts_total",
    help: "Total webhook delivery attempts",
    labelNames: ["outcome"] as const,
    registers: [metricsRegistry],
});

export const deliveriesTotal = new Counter({
    name: "relayforge_deliveries_total",
    help: "Total terminal delivery outcomes",
    labelNames: ["status"] as const,
    registers: [metricsRegistry],
});

export const deliveryRetriesTotal = new Counter({
    name: "relayforge_delivery_retries_total",
    help: "Total webhook delivery retries",
    registers: [metricsRegistry],
});

export const deliveryDuration = new Histogram({
    name: "relayforge_delivery_duration_seconds",
    help: "Time spent processing a webhook delivery attempt",
    labelNames: ["outcome"] as const,
    buckets: [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 30],
    registers: [metricsRegistry],
});

// Return metrics in Prometheus text format
export async function getMetrics(): Promise<string> {
    return metricsRegistry.metrics();
}

// Worker process gets its own metrics HTTP server.
// The API process has its own /metrics Express route.
//
// The delivery counters only ever exist in this process's registry, so the
// browser must be able to read this endpoint directly. That requires CORS
// headers on this bare node:http server (the Express `cors()` middleware in
// app.ts does not apply here). Origins follow the same CORS_ORIGINS variable
// as the API and default to "*", like the API default.
function resolveMetricsCorsOrigin(requestOrigin: string | undefined): string {
    const configured = (process.env.CORS_ORIGINS ?? "")
        .split(",")
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0);

    if (configured.length === 0) return "*";

    if (requestOrigin && configured.includes(requestOrigin)) {
        return requestOrigin;
    }

    // Not an allowed origin: send no ACAO header (the browser blocks the read)
    // rather than a misleading wildcard.
    return "";
}

export function startWorkerMetricsServer(port = 9464): void {
    const server = createServer(async (req, res) => {
        const corsOrigin = resolveMetricsCorsOrigin(
            req.headers.origin
        );

        const corsHeaders: Record<string, string> = {
            Vary: "Origin",
            "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
            "Access-Control-Allow-Headers": "Accept, Content-Type",
            "Access-Control-Max-Age": "600",
        };

        if (corsOrigin) {
            corsHeaders["Access-Control-Allow-Origin"] = corsOrigin;
        }

        if (req.method === "OPTIONS") {
            res.writeHead(204, corsHeaders);
            res.end();
            return;
        }

        if (req.url !== "/metrics" || req.method !== "GET") {
            res.writeHead(404, corsHeaders);
            res.end("Not Found");
            return;
        }

        try {
            const metrics = await metricsRegistry.metrics();

            res.writeHead(200, {
                ...corsHeaders,
                "Content-Type": metricsRegistry.contentType,
            });

            res.end(metrics);
        } catch {
            res.writeHead(500, corsHeaders);
            res.end("Unable to collect metrics");
        }
    });

    server.listen(port, "0.0.0.0", () => {
        console.log(`Worker metrics available on port ${port}`);
    });
}
