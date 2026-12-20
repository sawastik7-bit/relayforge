
import { pool } from "../config/db.js";
import {
    generateApiKey,
    hashApiKey
} from "../utils/apiKey.js";

type ProjectApiKey = {
    id: string;
    project_id: string;
    name: string;
    key_hash: string;
    is_active: boolean;
    created_at: Date;
};

// CREATE API KEY
export async function createProjectApiKey(
    projectId: string,
    userId: string,
    name: string
) {
    // 1. Generate original API key
    const apiKey = generateApiKey();

    // 2. Hash the API key
    const keyHash = hashApiKey(apiKey);

    // 3. Store the hash only if the project belongs to this user
    const result = await pool.query<ProjectApiKey>(
        `INSERT INTO project_api_keys
            (project_id, name, key_hash)
         SELECT id, $3, $4
         FROM projects
         WHERE id = $1 AND user_id = $2
         RETURNING id, project_id, name, is_active, created_at`,
        [projectId, userId, name, keyHash]
    );

    // 4. Project does not exist or does not belong to user
    if (!result.rows[0]) {
        return null;
    }

    // 5. Return original key only during creation
    return {
        ...result.rows[0],
        apiKey
    };
}
