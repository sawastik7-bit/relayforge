
import { Router } from "express";
import { getMetrics, metricsRegistry } from "../services/metrics.service.js";

const router = Router();

router.get("/", async (_req, res) => {
    try {
        const metrics = await getMetrics();

        res.setHeader("Content-Type", metricsRegistry.contentType);
        res.status(200).send(metrics);
    } catch {
        res.status(500).send("Unable to collect metrics");
    }
});

export default router;
