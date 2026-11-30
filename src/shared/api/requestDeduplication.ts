type RequestDescriptor = {
    path: string;
    method: string;
    params?: unknown;
    body?: unknown;
};

const inFlightRequests = new Map<string, Promise<unknown>>();
let fingerprintKeyPromise: Promise<CryptoKey> | undefined;

const getFingerprintKey = () => {
    if (!globalThis.crypto?.subtle) {
        throw new Error('Secure request deduplication requires Web Crypto support.');
    }

    fingerprintKeyPromise ??= globalThis.crypto.subtle.generateKey(
        { name: 'HMAC', hash: 'SHA-256', length: 256 },
        false,
        ['sign'],
    );
    return fingerprintKeyPromise;
};

const createRequestKey = async ({ path, method, params, body }: RequestDescriptor) => {
    const request = JSON.stringify({
        method: method.toUpperCase(),
        path,
        hasParams: params !== undefined,
        params,
        hasBody: body !== undefined,
        body,
    });
    const signature = await globalThis.crypto.subtle.sign(
        'HMAC',
        await getFingerprintKey(),
        new TextEncoder().encode(request),
    );

    return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('');
};

export const runWithRequestDeduplication = async <T>(
    descriptor: RequestDescriptor,
    request: () => Promise<T>,
): Promise<T> => {
    const key = await createRequestKey(descriptor);
    const inFlightRequest = inFlightRequests.get(key);
    if (inFlightRequest) return inFlightRequest as Promise<T>;

    const pendingRequest = Promise.resolve().then(request);
    inFlightRequests.set(key, pendingRequest);

    const removeRequest = () => {
        if (inFlightRequests.get(key) === pendingRequest) {
            inFlightRequests.delete(key);
        }
    };
    pendingRequest.then(removeRequest, removeRequest);

    return pendingRequest;
};
