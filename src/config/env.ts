
import dotenv from "dotenv";

dotenv.config();

export const PORT = Number(process.env.PORT) || 5000;

export const NODE_ENV = process.env.NODE_ENV || "development";

const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret) {
    throw new Error("JWT_SECRET is missing from environment variables");
}

export const JWT_SECRET: string = jwtSecret;


export const REDIS_URL =
  process.env.REDIS_URL || "redis://localhost:6380";

export const CORS_ORIGINS =
  process.env.CORS_ORIGINS || "http://localhost:5173";
