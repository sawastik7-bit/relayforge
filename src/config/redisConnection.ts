
import { createClient } from "redis";

const redisUrl = process.env.REDIS_URL;

if (!redisUrl) {
    throw new Error("REDIS_URL is missing");
}

const client = createClient({
    url: redisUrl
});

client.on("error", (err) => {
    console.error("Redis error:", err);
});

export async function connectRedis() {
    if (!client.isOpen) {
        await client.connect();
        console.log("Redis connected successfully");
    }
}

export default client;
