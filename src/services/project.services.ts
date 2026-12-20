import { pool } from "../config/db.js";

type Project = {
    id: string;
    user_id: string;
    name: string;
    description: string | null;
    created_at: Date;
    updated_at: Date;
};

// GET ALL PROJECTS
export async function getProjects(userId: string) {
    const result = await pool.query<Project>(
        `SELECT * FROM projects
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [userId]
    );

    return result.rows;
}

// GET ONE PROJECT
export async function getProjectById(projectId: string, userId: string) {
    const result = await pool.query<Project>(
        `SELECT * FROM projects
         WHERE id = $1 AND user_id = $2`,
        [projectId, userId]
    );

    return result.rows[0] ?? null;
}

// CREATE PROJECT
export async function createProjectService(
    userId: string,
    name: string,
    description: string | null
) {
    const result = await pool.query<Project>(
        `INSERT INTO projects (user_id, name, description)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [userId, name, description]
    );

    return result.rows[0];
}

// UPDATE PROJECT
export async function updateProjectService(
    projectId: string,
    userId: string,
    name: string,
    description: string | null
) {
    const result = await pool.query<Project>(
        `UPDATE projects
         SET name = $1,
             description = $2,
             updated_at = NOW()
         WHERE id = $3 AND user_id = $4
         RETURNING *`,
        [name, description, projectId, userId]
    );

    return result.rows[0] ?? null;
}

// DELETE PROJECT
export async function deleteProjectService(
    projectId: string,
    userId: string
) {
    const result = await pool.query<Project>(
        `DELETE FROM projects
         WHERE id = $1 AND user_id = $2
         RETURNING *`,
        [projectId, userId]
    );

    return result.rows[0] ?? null;
}