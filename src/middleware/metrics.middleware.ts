
import type { Request, Response, NextFunction } from "express";
import {
    httpRequestsTotal,
    httpRequestDuration,
} from "../services/metrics.service.js";

export function metricsMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
): void {
    // Do not count requests to the metrics endpoint itself.
    if (req.path === "/metrics") {
        next();
        return;
    }

    const start = process.hrtime.bigint();

    res.on("finish", () => {
        const durationSeconds =
            Number(process.hrtime.bigint() - start) / 1_000_000_000;

        // Use the Express route template instead of raw URLs
        // to avoid creating a separate metric for every ID.
        const route = req.route?.path
            ? `${req.baseUrl}${req.route.path}`
            : "unmatched";

        const labels = {
            method: req.method,
            route,
        };

        httpRequestsTotal.inc({
            ...labels,
            status_code: String(res.statusCode),
        });

        httpRequestDuration.observe(labels, durationSeconds);
    });

    next();
}
