
import pino from "pino";
import { NODE_ENV } from "../config/env.js";

const logger = pino({
    level: NODE_ENV === "production" ? "info" : "debug",

    base: {
        service: process.env.SERVICE_NAME ?? "relayforge",
        environment: NODE_ENV,
    },

    timestamp: pino.stdTimeFunctions.isoTime,

    redact: {
        paths: [
            "password",
            "password_hash",
            "token",
            "accessToken",
            "authorization",
            "headers.authorization",
            "secret",
            "apiKey",
            "key_hash",
            "payload",
        ],
        censor: "[REDACTED]",
    },
});

export default logger;
