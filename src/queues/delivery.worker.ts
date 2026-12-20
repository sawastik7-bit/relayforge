
import { Worker } from "bullmq";
import logger from "../utils/logger.js";

import {
    deliveryAttemptsTotal,
    deliveriesTotal,
    deliveryRetriesTotal,
    deliveryDuration,
    startWorkerMetricsServer,
} from "../services/metrics.service.js";

import {
    isPermanentGuardedFetchError
} from "guarded-fetch";

import {
    classifyDeliveryError
} from "../utils/classifyDeliveryError.js";

import {
    sendWebhook
} from "../utils/guardedWebhookFetch.js";

import {
    getDeliveryDetails,
    updateDeliveryStatus,
    incrementDeliveryAttemptCount,
    claimDelivery
} from "../services/delivery.service.js";

import {
    getNextAttemptNumber,
    createDeliveryAttempt,
    completeDeliveryAttempt
} from "../services/deliveryAttempts.service.js";
import bullmqConnection from "../config/bullmq.js";


type DeliveryJobData = {
    deliveryId: string;
};


async function processJob(
    deliveryId: string,
    isFinalAttempt: boolean
): Promise<void> {

    const claimedDelivery = await claimDelivery(deliveryId);

    if (!claimedDelivery) {
        logger.warn(
            { deliveryId },
            "Delivery could not be claimed. Skipping."
        );
        return;
    }

    // Fetch delivery details from PostgreSQL
    const deliveryDetails = await getDeliveryDetails(deliveryId);

    if (!deliveryDetails) {
        throw new Error(`Delivery not found: ${deliveryId}`);
    }

    // Calculate the next attempt number
    const attemptNumber = await getNextAttemptNumber(deliveryId);

    // Create an attempt record
    const attempt = await createDeliveryAttempt({
        deliveryId,
        attemptNumber
    });

    if (!attempt) {
        throw new Error("Could not create delivery attempt");
    }

    // Increment the delivery attempt counter
    await incrementDeliveryAttemptCount(deliveryId);

    // Start measuring actual webhook processing time
    const startTime = Date.now();

    logger.info(
        {
            deliveryId,
            attemptNumber,
        },
        "Webhook delivery started"
    );

    let responseStatus: number;
    let responseBody: string;

    // Send the guarded HTTP webhook request
    try {
        const result = await sendWebhook({
            url: deliveryDetails.url,
            deliveryId,
            eventName: deliveryDetails.event_name,
            payload: deliveryDetails.payload,
            secret: deliveryDetails.secret
        });

        responseStatus = result.status;
        responseBody = result.body;

    } catch (error) {

        const durationMs = Date.now() - startTime;
        const durationSeconds = durationMs / 1000;

        // Determine whether this is a permanent security/validation error
        const permanentGuardError =
            isPermanentGuardedFetchError(error);

        // Classify network-level errors
        const classification = classifyDeliveryError(error);

        const retryable = permanentGuardError
            ? false
            : classification.retryable;

        const errorMessage = error instanceof Error
            ? error.message
            : "Unknown network error";

        // Complete the attempt record
        await completeDeliveryAttempt({
            attemptId: attempt.id,
            status: "failed",
            httpStatusCode: null,
            responseBody: null,
            errorMessage: `${classification.reason}: ${errorMessage}`,
            durationMs
        });

        // Update delivery status
        await updateDeliveryStatus(
            deliveryId,
            retryable && !isFinalAttempt
                ? "pending"
                : "failed"
        );

        // Record failed attempt metrics
        deliveryAttemptsTotal.inc({ outcome: "failure" });

        deliveryDuration.observe(
            { outcome: "failure" },
            durationSeconds
        );

        if (retryable && !isFinalAttempt) {

            deliveryRetriesTotal.inc();

            logger.warn(
                {
                    deliveryId,
                    attemptNumber,
                    durationSeconds,
                    error: errorMessage,
                    retryReason: classification.reason,
                },
                "Webhook delivery will be retried"
            );

            // Throwing tells BullMQ to retry
            throw error;
        }

        // Terminal failure
        deliveriesTotal.inc({ status: "failed" });

        logger.error(
            {
                deliveryId,
                attemptNumber,
                durationSeconds,
                error: errorMessage,
                permanentGuardError,
                finalAttempt: isFinalAttempt,
            },
            "Webhook delivery permanently failed"
        );

        return;
    }

    const durationMs = Date.now() - startTime;
    const durationSeconds = durationMs / 1000;

    // Handle successful HTTP responses
    if (responseStatus >= 200 && responseStatus < 300) {

        await completeDeliveryAttempt({
            attemptId: attempt.id,
            status: "success",
            httpStatusCode: responseStatus,
            responseBody,
            errorMessage: null,
            durationMs
        });

        await updateDeliveryStatus(deliveryId, "success");

        // Record success metrics
        deliveryAttemptsTotal.inc({ outcome: "success" });
        deliveriesTotal.inc({ status: "success" });

        deliveryDuration.observe(
            { outcome: "success" },
            durationSeconds
        );

        logger.info(
            {
                deliveryId,
                attemptNumber,
                httpStatusCode: responseStatus,
                durationSeconds,
            },
            "Webhook delivery succeeded"
        );

        return;
    }

    // Classify HTTP failures
    const retryable =
        responseStatus === 408 ||
        responseStatus === 429 ||
        responseStatus >= 500;

    // Complete failed attempt
    await completeDeliveryAttempt({
        attemptId: attempt.id,
        status: "failed",
        httpStatusCode: responseStatus,
        responseBody,
        errorMessage: `Webhook returned HTTP ${responseStatus}`,
        durationMs
    });

    // Record failed attempt metrics
    deliveryAttemptsTotal.inc({ outcome: "failure" });

    deliveryDuration.observe(
        { outcome: "failure" },
        durationSeconds
    );

    if (!retryable) {

        // Permanent HTTP failure: no retry
        await updateDeliveryStatus(deliveryId, "failed");

        deliveriesTotal.inc({ status: "failed" });

        logger.error(
            {
                deliveryId,
                attemptNumber,
                httpStatusCode: responseStatus,
                durationSeconds,
            },
            "Webhook delivery failed permanently"
        );

        return;
    }

    // Handle retryable HTTP failures
    await updateDeliveryStatus(
        deliveryId,
        isFinalAttempt ? "failed" : "pending"
    );

    if (isFinalAttempt) {

        deliveriesTotal.inc({ status: "failed" });

        logger.error(
            {
                deliveryId,
                attemptNumber,
                httpStatusCode: responseStatus,
                durationSeconds,
            },
            "All delivery attempts exhausted"
        );

    } else {

        deliveryRetriesTotal.inc();

        logger.warn(
            {
                deliveryId,
                attemptNumber,
                httpStatusCode: responseStatus,
                durationSeconds,
            },
            "Webhook returned a retryable HTTP response"
        );
    }

    // Throw to activate BullMQ retry
    throw new Error(
        `Retryable webhook failure: HTTP ${responseStatus}`
    );
}


// Create BullMQ worker
const worker = new Worker<DeliveryJobData>(
    "webhook-deliveries",

    async (job) => {

        const maxAttempts = job.opts.attempts ?? 1;

        const isFinalAttempt =
            job.attemptsMade + 1 >= maxAttempts;

        logger.info(
            {
                jobId: job.id,
                deliveryId: job.data.deliveryId,
                attempt: job.attemptsMade + 1,
                maxAttempts,
            },
            "BullMQ job received"
        );

        await processJob(
            job.data.deliveryId,
            isFinalAttempt
        );
    },

    {
        connection:bullmqConnection
    }
);


// Worker event listeners
worker.on("completed", (job) => {
    logger.info(
        {
            jobId: job.id,
            deliveryId: job.data.deliveryId,
        },
        "BullMQ job completed"
    );
});

worker.on("failed", (job, error) => {
    logger.error(
        {
            jobId: job?.id,
            deliveryId: job?.data.deliveryId,
            error: error.message,
        },
        "BullMQ job failed"
    );
});

worker.on("error", (error) => {
    logger.error(
        {
            error: error.message,
        },
        "BullMQ worker error"
    );
});


// Start worker metrics endpoint
startWorkerMetricsServer(9464);

logger.info("RelayForge delivery worker started");

export default worker;
