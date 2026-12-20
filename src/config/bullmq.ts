import "dotenv/config";
import {Redis} from "ioredis";

const redisUrl = process.env.REDIS_URL;

if (!redisUrl) {
    throw new Error("REDIS_URL is missing");
}

const bullmqConnection = new Redis(redisUrl, {
    maxRetriesPerRequest: null
});

export default bullmqConnection;