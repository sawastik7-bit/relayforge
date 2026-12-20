
import { addDeliveryJob } from "./delivery.queue.js";
import { pool } from "../config/db.js";
import logger from "../utils/logger.js";

type PendingDelivery = {
    id: string;
};


export async function jobPublisher(): Promise<void> {
    try {
        const pendingPublishRows = await publishJobs();

        if (pendingPublishRows.length === 0) {
            logger.debug("No pending deliveries to publish");
            return;
        }

        logger.info(
            {
                pendingCount: pendingPublishRows.length,
            },
            "Found pending deliveries"
        );

        // Publish each delivery independently to BullMQ
        for (const delivery of pendingPublishRows) {
            try {
                const result = await addDeliveryJob(delivery.id);

                if (result.success) {
                    await pool.query(
                        `UPDATE deliveries
                         SET published_at = NOW(),
                             updated_at = NOW()
                         WHERE id = $1
                           AND published_at IS NULL`,
                        [result.deliveryId]
                    );

                    logger.info(
                        {
                            deliveryId: result.deliveryId,
                            jobId: result.jobId,
                        },
                        "Delivery successfully published to BullMQ"
                    );
                }

            } catch (error) {
                logger.error(
                    {
                        deliveryId: delivery.id,
                        error: error instanceof Error
                            ? error.message
                            : String(error),
                    },
                    "Failed to publish delivery"
                );
            }
        }

    } catch (error) {
        logger.error(
            {
                error: error instanceof Error
                    ? error.message
                    : String(error),
            },
            "Job publisher failed"
        );
    }
}


const publishJobs = async (): Promise<PendingDelivery[]> => {
    try {
        const result = await pool.query<PendingDelivery>(
            `SELECT id
             FROM deliveries
             WHERE status = 'pending'
               AND published_at IS NULL
             ORDER BY created_at ASC
             LIMIT 50`
        );

        return result.rows;

    } catch (error) {
        throw new Error(
            "Fetching pending deliveries from PostgreSQL failed",
            {
                cause: error
            }
        );
    }
};


const sleep = (ms: number): Promise<void> => {
    return new Promise((resolve) => setTimeout(resolve, ms));
};

async function startPublisher(): Promise<void> {
    logger.info("RelayForge delivery publisher started");

    while (true) {
        await jobPublisher();
        await sleep(20000);
    }
}

startPublisher().catch((error) => {
    logger.fatal(
        { error: error instanceof Error ? error.message : String(error) },
        "Publisher stopped unexpectedly"
    );

    process.exit(1);
});