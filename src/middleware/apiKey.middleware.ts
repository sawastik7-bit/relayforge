
import type { Request, Response, NextFunction } from "express";

import { pool } from "../config/db.js";
import { hashApiKey } from "../utils/apiKey.js";

type ApiKeyRecord = {
    project_id: string;
};

export async function authenticateApiKey(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        // 1. Extract Authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            res.status(401).json({
                success: false,
                message: "API key missing"
            });
            return;
        }

        // 2. Extract the actual API key
        const apiKey = authHeader.split(" ")[1];

        if (!apiKey) {
            res.status(401).json({
                success: false,
                message: "Invalid authorization header"
            });
            return;
        }

        // 3. Hash the received API key
        const keyHash = hashApiKey(apiKey);

        // 4. Find an active API key in PostgreSQL
        const result = await pool.query<ApiKeyRecord>(
            `SELECT project_id
             FROM project_api_keys
             WHERE key_hash = $1
             AND is_active = TRUE`,
            [keyHash]
        );

        // 5. Reject invalid or revoked keys
        const apiKeyRecord = result.rows[0];

        if (!apiKeyRecord) {
            res.status(401).json({
                success: false,
                message: "Invalid or revoked API key"
            });
            return;
        }

        // 6. Attach the authenticated project's ID
        req.projectId = apiKeyRecord.project_id;

        // 7. Continue to the next middleware/controller
        next();

    } catch (error) {
        console.error("API key authentication error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}
