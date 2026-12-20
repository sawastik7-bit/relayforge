
import express from "express";
import cors from "cors";
import helmet from "helmet";
import {pinoHttp} from "pino-http";

import { CORS_ORIGINS } from "./config/env.js";

import logger from "./utils/logger.js";
import { metricsMiddleware } from "./middleware/metrics.middleware.js";
import metricsRouter from "./routes/metrics.routes.js";

import authRouter from "./routes/auth.routes.js";
import userRouter from "./routes/user.routes.js";
import projectRouter from "./routes/project.routes.js";
import endpointRouter from "./routes/endpoint.routes.js";
import apiKeyRouter from "./routes/apiKey.routes.js";
import eventRouter from "./routes/event.routes.js";
import deliveryRouter from "./routes/delivery.routes.js";

const app = express();

/**
 * CORS
 *
 * The console is served from a different origin than the API (Vite dev server
 * on 5173, API on 5000), so every browser request is cross-origin.
 *
 * - CORS_ORIGINS unset  -> allow any origin (default, matches the previous
 *   `cors()` behaviour so nothing that worked before can break).
 * - CORS_ORIGINS set    -> allow only that comma-separated list. Requests with
 *   no Origin header (curl, server-to-server) are always allowed.
 *
 * The middleware is registered before every route, so both success and error
 * responses carry the headers.
 */
const allowedOrigins = CORS_ORIGINS;

const corsOptions: cors.CorsOptions =
    allowedOrigins.length === 0
        ? {
              origin: "*",
              methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE"],
              allowedHeaders: ["Content-Type", "Authorization"],
              maxAge: 600
          }
        : {
              origin: (origin, callback) => {
                  if (!origin || allowedOrigins.includes(origin)) {
                      callback(null, true);
                      return;
                  }

                  callback(null, false);
              },
              methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE"],
              allowedHeaders: ["Content-Type", "Authorization"],
              maxAge: 600
          };

// Security and request parsing
app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json());

// Structured HTTP logging
app.use(pinoHttp({ logger }));

// HTTP request metrics
app.use(metricsMiddleware);

// Prometheus metrics endpoint
app.use("/metrics", metricsRouter);

// Application routes
app.use("/relayforge/auth", authRouter);
app.use("/relayforge/users", userRouter);
app.use("/relayforge/projects", projectRouter);
app.use("/relayforge", endpointRouter);
app.use("/relayforge", apiKeyRouter);
app.use("/relayforge", eventRouter);
app.use("/relayforge", deliveryRouter);

// Root health response
app.get("/", (_req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to RelayForge API",
        status: "running"
    });
});

// Handle unknown routes
app.use((_req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found"
    });
});

export default app;
