import {pool} from "../config/db.js";


type CreateAttemptInput={
    deliveryId:string,
    attemptNumber:number,
}


export async function createDeliveryAttempt(data: CreateAttemptInput) {
    const result = await pool.query(
        `INSERT INTO delivery_attempts (
            delivery_id,
            attempt_number,
            status
        )
        VALUES ($1, $2, $3)
        RETURNING *`,
        [data.deliveryId, data.attemptNumber, "failed"]
    );

    return result.rows[0];
}




type CompleteAttemptInput = {
    attemptId: string;
    status: "success" | "failed";
    httpStatusCode: number | null;
    responseBody: string | null;
    errorMessage: string | null;
    durationMs: number;
};

export async function completeDeliveryAttempt(data: CompleteAttemptInput) {
    const result = await pool.query(
        `UPDATE delivery_attempts
         SET status = $1,
             http_status_code = $2,
             response_body = $3,
             error_message = $4,
             duration_ms = $5,
             completed_at = NOW()
         WHERE id = $6
         RETURNING *`,
        [
            data.status,
            data.httpStatusCode,
            data.responseBody,
            data.errorMessage,
            data.durationMs,
            data.attemptId
        ]
    );

    return result.rows[0] ?? null;
}


export type DeliveryAttemptRow = {
    id: string;
    delivery_id: string;
    attempt_number: number;
    status: "in_progress" | "success" | "failed";
    http_status_code: number | null;
    response_body: string | null;
    response_body_truncated: boolean;
    error_message: string | null;
    duration_ms: number | null;
    started_at: Date;
    completed_at: Date | null;
};

/** Attempt history is stored under this limit, which matches the worker's
 *  8 KB response cap with headroom; larger bodies are flagged as truncated. */
const ATTEMPT_RESPONSE_BODY_LIMIT = 2000;

/**
 * Read the attempt history for one delivery straight from delivery_attempts.
 * Ordered oldest-first so the UI can render a timeline.
 */
export async function listDeliveryAttempts(
    deliveryId: string
): Promise<DeliveryAttemptRow[]> {
    const result = await pool.query<DeliveryAttemptRow>(
        `SELECT
            id,
            delivery_id,
            attempt_number,
            status,
            http_status_code,
            LEFT(response_body, ${ATTEMPT_RESPONSE_BODY_LIMIT}) AS response_body,
            (
                response_body IS NOT NULL
                AND length(response_body) > ${ATTEMPT_RESPONSE_BODY_LIMIT}
            ) AS response_body_truncated,
            error_message,
            duration_ms,
            started_at,
            completed_at
         FROM delivery_attempts
         WHERE delivery_id = $1
         ORDER BY attempt_number ASC`,
        [deliveryId]
    );

    return result.rows;
}

export async function getNextAttemptNumber(deliveryId: string): Promise<number> {
    const result = await pool.query<{ next_attempt: number }>(
        `SELECT COALESCE(MAX(attempt_number), 0) + 1 AS next_attempt
         FROM delivery_attempts
         WHERE delivery_id = $1`,
        [deliveryId]
    );

    return result.rows[0]?.next_attempt ?? 1;
}
