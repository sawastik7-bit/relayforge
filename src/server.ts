import app from "./app.js";
import { PORT } from "./config/env.js";
import { pool } from "./config/db.js";
import {connectRedis} from "./config/redisConnection.js";

async function startServer() {
  try {
    await pool.query("SELECT NOW()");
    console.log("PostgreSQL connected successfully");
    await connectRedis();
    console.log("Redis connected successfully");

    app.listen(PORT, () => {
      console.log(`RelayForge running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
}

startServer();