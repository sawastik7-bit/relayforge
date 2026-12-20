
import type { PoolClient } from "pg";

type Event = {
    id: string;
    project_id: string;
    event_name: string;
    payload: Record<string, unknown>;
    created_at: Date;
};

type EventInput = {
    project_id: string;
    event_name: string;
    payload: Record<string, unknown>;
};

export const createEventService = async (
    data: EventInput,
    client: PoolClient
) => {
    const { project_id, event_name, payload } = data;

    const result = await client.query<Event>(
        `INSERT INTO events (project_id, event_name, payload)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [project_id, event_name, JSON.stringify(payload)]
    );

    return result.rows[0];
};
