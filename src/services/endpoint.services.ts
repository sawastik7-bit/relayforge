
import { pool } from "../config/db.js";

type Endpoint = {
    id: string;
    project_id: string;
    url: string;
    secret: string | null;
    is_active: boolean;
    created_at: Date;
};

// CREATE ENDPOINT
export async function createEndpoint(
    projectId: string,
    userId: string,
    url: string
) {
    const result = await pool.query<Endpoint>(
        `INSERT INTO endpoints (project_id, url)
         SELECT id, $3
         FROM projects
         WHERE id = $1 AND user_id = $2
         RETURNING *`,
        [projectId, userId, url]
    );

    return result.rows[0] ?? null;
}

// GET ALL ENDPOINTS OF A PROJECT
export async function getEndpoints(
    projectId: string,
    userId: string
) {
    const result = await pool.query<Endpoint>(
        `SELECT endpoints.*
         FROM endpoints
         INNER JOIN projects
         ON endpoints.project_id = projects.id
         WHERE projects.id = $1
         AND projects.user_id = $2
         ORDER BY endpoints.created_at DESC`,
        [projectId, userId]
    );

    return result.rows;
}

// DELETE ENDPOINT
export async function deleteEndpoint(
    endpointId: string,
    userId: string
) {
    const result = await pool.query<Endpoint>(
        `DELETE FROM endpoints
         WHERE id = $1
         AND project_id IN (
             SELECT id FROM projects WHERE user_id = $2
         )
         RETURNING *`,
        [endpointId, userId]
    );

    return result.rows[0] ?? null;
}
