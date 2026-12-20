
import {
    guardedFetch,
    readBodyAsText
} from "guarded-fetch";
import { createHmac } from "node:crypto";

type WebhookRequest = {
    url: string;
    deliveryId: string;
    eventName: string;
    payload: Record<string, unknown>;
    secret: string | null;
};

export async function sendWebhook(data: WebhookRequest) {

    const body = JSON.stringify(data.payload);

const signature = data.secret
    ? createHmac("sha256", data.secret)
        .update(body)
        .digest("hex")
    : null;

    const response = await guardedFetch(data.url, {
        method: "POST",
        headers: {
            "content-type": "application/json",
            "x-relayforge-delivery": data.deliveryId,
            "x-relayforge-event": data.eventName,
             ...(signature && {
        "x-relayforge-signature": `sha256=${signature}`
    })
        },
        body: JSON.stringify(data.payload),

        // Entire request deadline
        timeoutMs: 10_000,

        // Reject redirects
        redirect: "error",

        // Hide detailed network errors
        opaqueErrors: true
    });

    // Limit the response body to 8 KB
    const responseBody = await readBodyAsText(response, {
        maxResponseBytes: 8 * 1024
    });

    return {
        status: response.status,
        body: responseBody
    };
}
3