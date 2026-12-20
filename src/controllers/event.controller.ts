
import type { Request, Response } from "express";
import { pool } from "../config/db.js";

import { createEventService } from "../services/event.service.js";
import { createDeliveries } from "../services/delivery.service.js";

export const createEvent = async (req: Request, res: Response) => {
    // 1. Validate event name
    const { event_name, payload } = req.body;

    if (
        typeof event_name !== "string" ||
        event_name.trim().length < 1 ||
        event_name.trim().length > 150
    ) {
        return res.status(400).json({
            success: false,
            message: "A valid event name is required"
        });
    }

    // 2. Validate payload
    if (
        payload === null ||
        typeof payload !== "object" ||
        Array.isArray(payload)
    ) {
        return res.status(400).json({
            success: false,
            message: "Payload must be a JSON object"
        });
    }

    // 3. Get authenticated project ID
    const projectId = req.projectId;

    if (!projectId) {
        return res.status(401).json({
            success: false,
            message: "Project authentication required"
        });
    }

    // 4. Get a dedicated PostgreSQL client
    const client = await pool.connect();

    try {
        // Start transaction
        await client.query("BEGIN");

        // 5. Insert event
        const event = await createEventService(
            {
                project_id: projectId,
                event_name: event_name.trim(),
                payload
            },
            client
        );

        if (!event) {
            throw new Error("Failed to create event");
        }

        // 6. Insert deliveries for active endpoints
        const deliveries = await createDeliveries(
            event.id,
            projectId,
            client
        );

        // 7. Commit both operations
        await client.query("COMMIT");

        // 8. Return successful response
        return res.status(201).json({
            success: true,
            message: "Event created successfully",
            data: {
                event,
                deliveries
            }
        });

    } catch (error) {
        // Roll back if anything failed
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            console.error("Transaction rollback failed:", rollbackError);
        }

        console.error("Create event error:", error);

        return res.status(500).json({
            success: false,
            message: "An error occurred while creating the event"
        });

    } finally {
        // Always release the database connection
        client.release();
    }
};
