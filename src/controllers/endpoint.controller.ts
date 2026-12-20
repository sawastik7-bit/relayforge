
import type { Request, Response } from "express";

import {
    createEndpoint,
    getEndpoints,
    deleteEndpoint
} from "../services/endpoint.services.js";

// CREATE ENDPOINT
export async function createEndpointController(
    req: Request,
    res: Response
): Promise<void> {
    try {
        const userId = req.userId;
        const projectId = req.params.projectId;

        const { url } = req.body as { url?: unknown };

        if (!userId) {
            res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
            return;
        }

        if (typeof projectId !== "string" || !projectId) {
            res.status(400).json({
                success: false,
                message: "Invalid project ID"
            });
            return;
        }

        if (typeof url !== "string" || !url.trim()) {
            res.status(400).json({
                success: false,
                message: "Endpoint URL is required"
            });
            return;
        }

        let parsedUrl: URL;

        try {
            parsedUrl = new URL(url.trim());
        } catch {
            res.status(400).json({
                success: false,
                message: "Invalid endpoint URL"
            });
            return;
        }

        if (
            parsedUrl.protocol !== "http:" &&
            parsedUrl.protocol !== "https:"
        ) {
            res.status(400).json({
                success: false,
                message: "Only HTTP and HTTPS URLs are allowed"
            });
            return;
        }

        const endpoint = await createEndpoint(
            projectId,
            userId,
            parsedUrl.toString()
        );

        if (!endpoint) {
            res.status(404).json({
                success: false,
                message: "Project not found"
            });
            return;
        }

        res.status(201).json({
            success: true,
            message: "Endpoint created successfully",
            data: endpoint
        });

    } catch (error) {
        console.error("Create endpoint error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}


// GET ALL ENDPOINTS OF A PROJECT
export async function getEndpointsController(
    req: Request,
    res: Response
): Promise<void> {
    try {
        const userId = req.userId;
        const projectId = req.params.projectId;

        if (!userId) {
            res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
            return;
        }

        if (typeof projectId !== "string" || !projectId) {
            res.status(400).json({
                success: false,
                message: "Invalid project ID"
            });
            return;
        }

        const endpoints = await getEndpoints(projectId, userId);

        res.status(200).json({
            success: true,
            message: "Endpoints fetched successfully",
            count: endpoints.length,
            data: endpoints
        });

    } catch (error) {
        console.error("Get endpoints error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}


// DELETE ENDPOINT
export async function deleteEndpointController(
    req: Request,
    res: Response
): Promise<void> {
    try {
        const userId = req.userId;
        const endpointId = req.params.endpointId;

        if (!userId) {
            res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
            return;
        }

        if (typeof endpointId !== "string" || !endpointId) {
            res.status(400).json({
                success: false,
                message: "Invalid endpoint ID"
            });
            return;
        }

        const endpoint = await deleteEndpoint(endpointId, userId);

        if (!endpoint) {
            res.status(404).json({
                success: false,
                message: "Endpoint not found"
            });
            return;
        }

        res.status(200).json({
            success: true,
            message: "Endpoint deleted successfully",
            data: endpoint
        });

    } catch (error) {
        console.error("Delete endpoint error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}
