import type { Request, Response } from "express";

import {
    listDeliveriesByProject,
    getDeliveryForUser,
    deliveryBelongsToUser,
    type DeliveryStatus
} from "../services/delivery.service.js";

import {
    listDeliveryAttempts
} from "../services/deliveryAttempts.service.js";

import { getProjectById } from "../services/project.services.js";

/**
 * Delivery read API.
 *
 * Every response below is read from PostgreSQL. Delivery status is never
 * inferred from BullMQ job state — the worker writes `deliveries.status` and
 * `delivery_attempts`, and these handlers simply report what was persisted.
 */

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_STATUSES: readonly DeliveryStatus[] = [
    "pending",
    "processing",
    "success",
    "failed"
];

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function isUuid(value: string): boolean {
    return UUID_PATTERN.test(value);
}

function isDeliveryStatus(value: string): value is DeliveryStatus {
    return (VALID_STATUSES as readonly string[]).includes(value);
}

/** Parse a positive integer query parameter, or return null when invalid. */
function parsePositiveInt(raw: unknown): number | null {
    if (typeof raw !== "string" || raw.trim() === "") return null;

    const value = Number(raw);

    if (!Number.isInteger(value) || value < 1) return null;

    return value;
}

// GET /relayforge/projects/:projectId/deliveries
export const getProjectDeliveries = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const userId = req.userId;
        const projectId = req.params.projectId;

        if (!userId) {
            res.status(401).json({ success: false, message: "Unauthorized" });
            return;
        }

        if (typeof projectId !== "string" || !isUuid(projectId)) {
            res.status(400).json({
                success: false,
                message: "A valid project ID is required"
            });
            return;
        }

        // Status filter (optional)
        const rawStatus = req.query.status;

        let status: DeliveryStatus | undefined;

        if (rawStatus !== undefined) {
            if (typeof rawStatus !== "string" || !isDeliveryStatus(rawStatus)) {
                res.status(400).json({
                    success: false,
                    message: `Status must be one of: ${VALID_STATUSES.join(", ")}`
                });
                return;
            }

            status = rawStatus;
        }

        // Pagination
        const rawLimit = req.query.limit;
        const rawPage = req.query.page;

        const limit = rawLimit === undefined ? DEFAULT_LIMIT : parsePositiveInt(rawLimit);
        const page = rawPage === undefined ? 1 : parsePositiveInt(rawPage);

        if (limit === null || limit > MAX_LIMIT) {
            res.status(400).json({
                success: false,
                message: `limit must be a positive integer up to ${MAX_LIMIT}`
            });
            return;
        }

        if (page === null) {
            res.status(400).json({
                success: false,
                message: "page must be a positive integer"
            });
            return;
        }

        // Explicit ownership check, reusing the project service so a project
        // the caller does not own is indistinguishable from a missing one.
        const project = await getProjectById(projectId, userId);

        if (!project) {
            res.status(404).json({
                success: false,
                message: "Project not found"
            });
            return;
        }

        const result = await listDeliveriesByProject({
            projectId,
            userId,
            status,
            limit,
            offset: (page - 1) * limit
        });

        res.status(200).json({
            success: true,
            count: result.deliveries.length,
            total: result.total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(result.total / limit)),
            summary: result.summary,
            data: result.deliveries
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// GET /relayforge/deliveries/:deliveryId
export const getDelivery = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const userId = req.userId;
        const deliveryId = req.params.deliveryId;

        if (!userId) {
            res.status(401).json({ success: false, message: "Unauthorized" });
            return;
        }

        if (typeof deliveryId !== "string" || !isUuid(deliveryId)) {
            res.status(400).json({
                success: false,
                message: "A valid delivery ID is required"
            });
            return;
        }

        const delivery = await getDeliveryForUser(deliveryId, userId);

        if (!delivery) {
            res.status(404).json({
                success: false,
                message: "Delivery not found"
            });
            return;
        }

        res.status(200).json({ success: true, data: delivery });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// GET /relayforge/deliveries/:deliveryId/attempts
export const getDeliveryAttempts = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const userId = req.userId;
        const deliveryId = req.params.deliveryId;

        if (!userId) {
            res.status(401).json({ success: false, message: "Unauthorized" });
            return;
        }

        if (typeof deliveryId !== "string" || !isUuid(deliveryId)) {
            res.status(400).json({
                success: false,
                message: "A valid delivery ID is required"
            });
            return;
        }

        const owned = await deliveryBelongsToUser(deliveryId, userId);

        if (!owned) {
            res.status(404).json({
                success: false,
                message: "Delivery not found"
            });
            return;
        }

        const attempts = await listDeliveryAttempts(deliveryId);

        res.status(200).json({
            success: true,
            count: attempts.length,
            data: attempts
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

