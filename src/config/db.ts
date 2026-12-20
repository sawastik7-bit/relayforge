
import pg from "pg";
import { NODE_ENV } from "./env.js";

const { Pool } = pg;

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
    throw new Error("DATABASE_URL is missing from environment variables");
}

export const pool = new Pool({
    connectionString: databaseUrl,
    ssl: NODE_ENV === "production"
        ? { rejectUnauthorized: false }
        : undefined,
});

pool.on("connect", () => {
    console.log("Connected to PostgreSQL");
});

pool.on("error", (error) => {
    console.error("Unexpected PostgreSQL pool error:", error);

    if (NODE_ENV === "production") {
        process.exit(1);
    }
});
