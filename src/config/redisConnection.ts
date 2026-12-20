
import { createClient } from "redis";

const client = createClient({
    url: "redis://localhost:6380"
});

client.on("error", (err) => {
    console.error("Redis error:", err);
});

export async function connectRedis() {
    await client.connect();
    console.log("Redis connected successfully");
}

export default client;
