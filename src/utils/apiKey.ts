
import crypto from "node:crypto";

// Generate a new API key
export function generateApiKey(): string {
    const randomKey = crypto.randomBytes(32).toString("hex");

    return `rf_live_${randomKey}`;
}

// Convert API key into SHA-256 hash
export function hashApiKey(apiKey: string): string {
    return crypto
        .createHash("sha256")
        .update(apiKey)
        .digest("hex");
}
