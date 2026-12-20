




import type { Request, Response } from "express";

import {
    createProjectApiKey
} from "../services/apiKey.service.js";

// CREATE PROJECT API KEY
export async function createApiKeyController(
    req: Request,
    res: Response
): Promise<void> {
    try {
        // 1. Get authenticated user ID from JWT middleware
        const userId = req.userId;

        // 2. Get project ID from URL parameters
        const projectId = req.params.projectId;

        // 3. Get API key name from request body
        const { name } = req.body as { name?: unknown };

        // Check authentication
        if (!userId) {
            res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
            return;
        }

        // Validate project ID
        if (typeof projectId !== "string" || !projectId) {
            res.status(400).json({
                success: false,
                message: "Invalid project ID"
            });
            return;
        }

        // Validate API key name
        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.trim().length > 100
        ) {
            res.status(400).json({
                success: false,
                message: "API key name must be between 1 and 100 characters"
            });
            return;
        }

        // 4. Call service to generate and store API key
        const apiKey = await createProjectApiKey(
            projectId,
            userId,
            name.trim()
        );

        // 5. Check whether project exists and belongs to user
        if (!apiKey) {
            res.status(404).json({
                success: false,
                message: "Project not found"
            });
            return;
        }

        // 6. Return API key to developer
        res.status(201).json({
            success: true,
            message: "API key generated successfully. Save it securely; it will not be shown again.",
            data: apiKey
        });

    } catch (error) {
        console.error("Create API key error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}
