
import dotenv from "dotenv";

dotenv.config();

export const PORT = Number(process.env.PORT) || 5000;
export const NODE_ENV = process.env.NODE_ENV || "development";
const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret) {
    throw new Error("JWT_SECRET is missing from environment variables");
}

export const JWT_SECRET: string = jwtSecret;

/**
 * Browser origins allowed to call the API, from the comma-separated
 * CORS_ORIGINS variable. An empty list means "allow any origin", which keeps
 * the previous `cors()` behaviour when the variable is unset.
 */
export const CORS_ORIGINS: readonly string[] = (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);