import { methodNotAllowed, noStoreResponse } from '@/server/backend/routeResponses';
import { proxyBackendRequest } from '@/server/backend/api-client';
import { requireRole } from '@/server/auth/requireRole';
import { validationErrorResponse } from '@/server/validation/validateRequest';

const ALLOWED_STATUSES = new Set(['due', 'upcoming']);

export async function GET(request: Request) {
    const forbidden = await requireRole(['owner']);
    if (forbidden) return noStoreResponse(forbidden);

    const incoming = new URL(request.url).searchParams;
    const statuses = incoming.getAll('status');
    if (
        statuses.length > 1
        || (statuses.length === 1 && !ALLOWED_STATUSES.has(statuses[0].trim()))
    ) {
        return noStoreResponse(validationErrorResponse({
            status: ['reminders.errors.statusInvalid'],
        }));
    }

    const search = statuses.length === 1
        ? `?${new URLSearchParams({ status: statuses[0].trim() }).toString()}`
        : '';
    return proxyBackendRequest(request, '/reminders', {
        search,
        noStore: true,
    });
}

export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const HEAD = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
