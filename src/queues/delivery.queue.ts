import { Queue } from "bullmq";
import bullmqConnection from "../config/bullmq.js";

const deliveryQueue = new Queue("webhook-deliveries", {
    connection:bullmqConnection
});

type PublishedObj = {
    success: true;
    deliveryId: string;
    jobId: string;
};

export const addDeliveryJob = async (
    deliveryId: string
): Promise<PublishedObj> => {

    const job = await deliveryQueue.add(
        "deliver-webhook",
        { deliveryId },
        {
            jobId: deliveryId,
            attempts: 4,
            backoff: {
                type: "exponential",
                delay: 1000
            },
            removeOnComplete: true,
            removeOnFail: false
        }
    );

    return {
        success: true,
        deliveryId,
        jobId: String(job.id)
    };
};

export default deliveryQueue;