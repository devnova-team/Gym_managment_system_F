import Cookies from 'js-cookie';
import i18n from 'i18next';
import { runWithRequestDeduplication } from '@/shared/api/requestDeduplication';

// Fetch-based client for TanStack Query. Auth cookies stay HttpOnly and are handled by the BFF.

const API_BASE_URL = '/api';

type RequestOptions = {
    method?: string;
    body?: unknown;
    params?: Record<string, unknown>;
    signal?: AbortSignal;
};

export class ApiError extends Error {
    status: number;
    data: unknown;

    constructor(status, data) {
        super(data?.message || `Request failed with status ${status}`);
        this.name = 'ApiError';
        this.status = status;
        this.data = data; // Same shape as RTK Query errors, so getApiErrorMessage() works for both.
    }
}

// Lifetime for the non-sensitive client session markers; auth tokens are HttpOnly server cookies.
export const SESSION_EXPIRY_DAYS = 1 / 48;

export const clearSessionAndRedirect = () => {
    Cookies.remove('isAuthenticated');
    Cookies.remove('user');
    Cookies.remove('token');
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login';
    }
};

const buildUrl = (path: string, params: RequestOptions['params']) => {
    const query = new URLSearchParams(
        Object.entries(params ?? {})
            .filter(([, value]) => value !== undefined && value !== null && value !== '')
            .map(([key, value]) => [key, String(value)]),
    ).toString();
    return `${API_BASE_URL}${path}${query ? `?${query}` : ''}`;
};

const send = (path: string, { method = 'GET', body, params, signal }: RequestOptions) => {
    const headers = new Headers({
        Accept: 'application/json',
        'Accept-Language': i18n.language || 'en',
    });
    if (body !== undefined) headers.set('Content-Type', 'application/json');

    const init: RequestInit = { method, headers, credentials: 'include', signal };
    if (body !== undefined) init.body = JSON.stringify(body);

    return fetch(buildUrl(path, params), init);
};

// Concurrent 401s (from both RTK Query and TanStack Query) share one refresh call:
// the refresh token rotates, so a second call would fail.
let refreshPromise = null;

export const refreshAccessToken = () => {
    refreshPromise ??= send('/auth/refresh', { method: 'POST' })
        .then((response) => response.ok)
        .catch(() => false)
        .finally(() => { refreshPromise = null; });
    return refreshPromise;
};

const parseBody = async (response) => {
    const text = await response.text();
    try {
        return text ? JSON.parse(text) : null;
    } catch {
        return { message: text };
    }
};

/**
 * Calls the app's /api routes and returns the parsed JSON body.
 * Throws ApiError (with `status` and `data`) for non-2xx responses.
 */
const performApiRequest = async (path: string, options: RequestOptions) => {
    let response = await send(path, options);

    if (response.status === 401) {
        if (await refreshAccessToken()) {
            response = await send(path, options);
        } else {
            clearSessionAndRedirect();
        }
    }

    const data = await parseBody(response);
    if (!response.ok) throw new ApiError(response.status, data);
    return data;
};

export async function apiRequest(path: string, options: RequestOptions = {}) {
    const method = options.method ?? 'GET';
    if (['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) {
        return performApiRequest(path, options);
    }

    return runWithRequestDeduplication(
        { path, method, params: options.params, body: options.body },
        () => performApiRequest(path, options),
    );
}
