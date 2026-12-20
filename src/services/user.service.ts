
import { pool } from "../config/db.js";

type SafeUser = {
    id: string;
    name: string;
    email: string;
    created_at: Date;
};

export async function getUserById(userId: string) {
    const result = await pool.query<SafeUser>(
        `SELECT id, name, email, created_at
         FROM users
         WHERE id = $1`,
        [userId]
    );

    return result.rows[0] ?? null;
}
