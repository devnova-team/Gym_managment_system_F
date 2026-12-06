export class ApiResponseEnvelopeError extends Error {
    constructor(endpoint: string, detail: string) {
        super(`${endpoint}: ${detail}`);
        this.name = 'ApiResponseEnvelopeError';
    }
}

export function isApiRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function unwrapApiEnvelope<T>(
    response: unknown,
    endpoint: string,
    parseData: (
        data: unknown,
        envelope: Readonly<Record<string, unknown>>,
    ) => T,
): T {
    if (!isApiRecord(response)) {
        throw new ApiResponseEnvelopeError(endpoint, 'expected a JSON response envelope.');
    }
    if (response.success !== true) {
        const message = typeof response.message === 'string' ? ` ${response.message}` : '';
        throw new ApiResponseEnvelopeError(endpoint, `response was unsuccessful.${message}`);
    }
    if (typeof response.message !== 'string') {
        throw new ApiResponseEnvelopeError(endpoint, 'envelope message must be a string.');
    }
    if (!Object.prototype.hasOwnProperty.call(response, 'data')) {
        throw new ApiResponseEnvelopeError(endpoint, 'envelope is missing data.');
    }

    return parseData(response.data, response);
}
