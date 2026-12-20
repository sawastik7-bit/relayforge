
import  { pool } from "../config/db.js";

import type { PoolClient } from "pg";

type Delivery = {
    id: string;
    event_id: string;
    endpoint_id: string;
    status: "pending" | "processing" | "failed" | "success";
    attempt_count: number;
    created_at: Date;
    updated_at: Date;
};

export const createDeliveries = async (
    eventId: string,
    projectId: string,
    client: PoolClient
) => {
    const result = await client.query<Delivery>(
        `INSERT INTO deliveries (event_id, endpoint_id)
         SELECT $1, endpoints.id
         FROM endpoints
         WHERE endpoints.project_id = $2
         AND endpoints.is_active = TRUE
         ON CONFLICT (event_id, endpoint_id) DO NOTHING
         RETURNING *`,
        [eventId, projectId]
    );

    return result.rows;
};
type DeliveryDetails = {
    id: string;
    event_name: string;
    payload: Record<string, unknown>;
    url: string;
    secret: string | null;
};

export const getDeliveryDetails = async (deliveryId: string) => {
    const result = await pool.query<DeliveryDetails>(
        `SELECT
            deliveries.id,
            events.event_name,
            events.payload,
            endpoints.url,
            endpoints.secret
         FROM deliveries
         INNER JOIN events
            ON deliveries.event_id = events.id
         INNER JOIN endpoints
            ON deliveries.endpoint_id = endpoints.id
         WHERE deliveries.id = $1`,
        [deliveryId]
    );

    return result.rows[0] ?? null;
};



export type DeliveryStatus =
    | "pending"
    | "processing"
    | "failed"
    | "success";

export const updateDeliveryStatus = async (
    deliveryId: string,
    status: DeliveryStatus
) => {
    const result = await pool.query<Delivery>(
        `UPDATE deliveries
         SET status = $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [status, deliveryId]
    );

    return result.rows[0] ?? null;
};




export async function incrementDeliveryAttemptCount(deliveryId: string) {
    const result = await pool.query(
        `UPDATE deliveries
         SET attempt_count = attempt_count + 1,
             updated_at = NOW()
         WHERE id = $1
         RETURNING attempt_count`,
        [deliveryId]
    );

    return result.rows[0] ?? null;
}



export async function claimDelivery(deliveryId: string) {
    const result = await pool.query(
        `UPDATE deliveries
         SET status = 'processing',
             updated_at = NOW()
         WHERE id = $1
           AND status = 'pending'
         RETURNING id`,
        [deliveryId]
    );

    return result.rows[0] ?? null;
}

/* ------------------------------------------------------------------ *
 * Read-side queries for the delivery observability API.
 *
 * Every query below reads the *persisted* delivery state from PostgreSQL.
 * BullMQ job state is never consulted: the worker is the only writer of
 * deliveries.status and delivery_attempts, so the database is the single
 * source of truth for what this API reports.
 * ------------------------------------------------------------------ */

export type DeliveryListRow = {
    id: string;
    event_id: string;
    endpoint_id: string;
    project_id: string;
    event_name: string;
    endpoint_url: string;
    status: DeliveryStatus;
    attempt_count: number;
    published_at: Date | null;
    created_at: Date;
    updated_at: Date;
};

export type DeliveryStatusCounts = {
    pending: number;
    processing: number;
    success: number;
    failed: number;
    total: number;
};

const DELIVERY_LIST_COLUMNS = `
    deliveries.id,
    deliveries.event_id,
    deliveries.endpoint_id,
    events.project_id,
    events.event_name,
    endpoints.url AS endpoint_url,
    deliveries.status,
    deliveries.attempt_count,
    deliveries.published_at,
    deliveries.created_at,
    deliveries.updated_at
`;

/**
 * List one page of deliveries for a project the caller owns.
 *
 * Returns the page rows, the unpaginated total for the active filter and a
 * per-status summary of the whole project. All three numbers are computed by
 * PostgreSQL; nothing here is inferred from queue state.
 */
export async function listDeliveriesByProject(options: {
    projectId: string;
    userId: string;
    status?: DeliveryStatus | undefined;
    limit: number;
    offset: number;
}): Promise<{
    deliveries: DeliveryListRow[];
    total: number;
    summary: DeliveryStatusCounts;
}> {
    const { projectId, userId, status, limit, offset } = options;

    // Ownership is enforced inside the query: a project id that does not
    // belong to the caller simply matches no rows.
    const fromAndOwnership = `
        FROM deliveries
        INNER JOIN events
            ON deliveries.event_id = events.id
        INNER JOIN endpoints
            ON deliveries.endpoint_id = endpoints.id
        INNER JOIN projects
            ON projects.id = events.project_id
        WHERE events.project_id = $1
          AND projects.user_id = $2`;

    const filters: unknown[] = [projectId, userId];
    let statusFilter = "";

    if (status) {
        filters.push(status);
        statusFilter = ` AND deliveries.status = $${filters.length}`;
    }

    const [rows, countResult, summaryResult] = await Promise.all([
        pool.query<DeliveryListRow>(
            `SELECT ${DELIVERY_LIST_COLUMNS}
             ${fromAndOwnership}${statusFilter}
             ORDER BY deliveries.created_at DESC, deliveries.id DESC
             LIMIT $${filters.length + 1}
             OFFSET $${filters.length + 2}`,
            [...filters, limit, offset]
        ),
        pool.query<{ total: string }>(
            `SELECT COUNT(*)::text AS total
             ${fromAndOwnership}${statusFilter}`,
            filters
        ),
        pool.query<{ status: DeliveryStatus; count: string }>(
            `SELECT deliveries.status, COUNT(*)::text AS count
             ${fromAndOwnership}
             GROUP BY deliveries.status`,
            [projectId, userId]
        ),
    ]);

    const summary: DeliveryStatusCounts = {
        pending: 0,
        processing: 0,
        success: 0,
        failed: 0,
        total: 0,
    };

    for (const row of summaryResult.rows) {
        const count = Number(row.count);

        if (
            row.status === "pending" ||
            row.status === "processing" ||
            row.status === "success" ||
            row.status === "failed"
        ) {
            summary[row.status] = count;
        }

        summary.total += count;
    }

    return {
        deliveries: rows.rows,
        total: Number(countResult.rows[0]?.total ?? 0),
        summary,
    };
}

export type DeliveryDetailRow = DeliveryListRow & {
    project_name: string;
    payload: Record<string, unknown>;
};

/**
 * A single delivery, scoped to the owning user.
 *
 * Returns null both when the id does not exist and when it belongs to someone
 * else, so this route cannot be used to probe for other tenants' deliveries.
 */
export async function getDeliveryForUser(
    deliveryId: string,
    userId: string
): Promise<DeliveryDetailRow | null> {
    const result = await pool.query<DeliveryDetailRow>(
        `SELECT
            ${DELIVERY_LIST_COLUMNS},
            projects.name AS project_name,
            events.payload
         FROM deliveries
         INNER JOIN events
            ON deliveries.event_id = events.id
         INNER JOIN endpoints
            ON deliveries.endpoint_id = endpoints.id
         INNER JOIN projects
            ON projects.id = events.project_id
         WHERE deliveries.id = $1
           AND projects.user_id = $2`,
        [deliveryId, userId]
    );

    return result.rows[0] ?? null;
}

/**
 * Cheap ownership probe used before reading a delivery's attempt history.
 */
export async function deliveryBelongsToUser(
    deliveryId: string,
    userId: string
): Promise<boolean> {
    const result = await pool.query(
        `SELECT 1
         FROM deliveries
         INNER JOIN events
            ON deliveries.event_id = events.id
         INNER JOIN projects
            ON projects.id = events.project_id
         WHERE deliveries.id = $1
           AND projects.user_id = $2`,
        [deliveryId, userId]
    );

    return result.rowCount === 1;
}
