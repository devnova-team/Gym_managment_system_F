import { methodNotAllowed, noStoreResponse } from '@/server/backend/routeResponses';
import { proxyBackendRequest } from '@/server/backend/api-client';
import { requireRole } from '@/server/auth/requireRole';

export async function GET(request: Request) {
    const forbidden = await requireRole(['owner', 'receptionist']);
    if (forbidden) return noStoreResponse(forbidden);

    return proxyBackendRequest(request, '/members/segmented', {
        search: '',
        noStore: true,
    });
}

export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const HEAD = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
