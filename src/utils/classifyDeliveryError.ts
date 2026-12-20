
export type DeliveryErrorClassification = {
    retryable: boolean;
    reason: string;
};

const RETRYABLE_ERROR_CODES = [
    "ECONNREFUSED",
    "ECONNRESET",
    "ETIMEDOUT",
    "EAI_AGAIN"
];

const PERMANENT_ERROR_CODES = [
    "ERR_INVALID_URL",
    "ERR_UNSUPPORTED_PROTOCOL",
    "ERR_INVALID_PROTOCOL"
];

export function classifyDeliveryError(
    error: unknown
): DeliveryErrorClassification {

    if (!(error instanceof Error)) {
        return {
            retryable: true,
            reason: "UNKNOWN_ERROR"
        };
    }

    const cause = error.cause;

    const errorCode = (
        cause as NodeJS.ErrnoException
    )?.code;

    if (
        errorCode &&
        RETRYABLE_ERROR_CODES.includes(errorCode)
    ) {
        return {
            retryable: true,
            reason: errorCode
        };
    }

    if (
        errorCode &&
        PERMANENT_ERROR_CODES.includes(errorCode)
    ) {
        return {
            retryable: false,
            reason: errorCode
        };
    }

    return {
        retryable: true,
        reason: errorCode ?? error.name
    };
}


