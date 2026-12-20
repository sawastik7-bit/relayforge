
import dotenv from "dotenv";

dotenv.config();

export const PORT = Number(process.env.PORT) || 5000;

export const NODE_ENV = process.env.NODE_ENV || "development";

export const JWT_SECRET = process.env.JWT_SECRET;

export const REDIS_URL =
  process.env.REDIS_URL || "redis://localhost:6380";

export const CORS_ORIGINS =
  process.env.CORS_ORIGINS || "http://localhost:5173";
