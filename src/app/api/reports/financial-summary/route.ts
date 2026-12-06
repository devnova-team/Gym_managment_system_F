import { isRealCalendarDate } from '@/shared/utils/date';
import { methodNotAllowed, noStoreResponse } from '@/server/backend/routeResponses';
import { proxyBackendRequest } from '@/server/backend/api-client';
import { requireRole } from '@/server/auth/requireRole';
import { validationErrorResponse } from '@/server/validation/validateRequest';

type SearchResult = { search: string } | { response: Response };

function buildFinancialSummarySearch(request: Request): SearchResult {
    const incoming = new URL(request.url).searchParams;
    const fromValues = incoming.getAll('from');
    const toValues = incoming.getAll('to');
    const from = fromValues.length === 1 ? fromValues[0].trim() : null;
    const to = toValues.length === 1 ? toValues[0].trim() : null;
    const validFrom = isRealCalendarDate(from) ? from : null;
    const validTo = isRealCalendarDate(to) ? to : null;
    const errors: Record<string, string[]> = {};

    if (validFrom === null) {
        errors.from = [fromValues.length === 0 ? 'finance.errors.dateRequired' : 'finance.errors.dateInvalid'];
    }

    if (validTo === null) {
        errors.to = [toValues.length === 0 ? 'finance.errors.dateRequired' : 'finance.errors.dateInvalid'];
    }

    if (validFrom === null || validTo === null) {
        return { response: noStoreResponse(validationErrorResponse(errors)) };
    }
    if (validFrom > validTo) {
        return {
            response: noStoreResponse(validationErrorResponse({
                from: ['finance.errors.dateRangeInvalid'],
            })),
        };
    }

    const forwarded = new URLSearchParams({ from: validFrom, to: validTo });
    return { search: `?${forwarded.toString()}` };
}

export async function GET(request: Request) {
    const forbidden = await requireRole(['owner']);
    if (forbidden) return noStoreResponse(forbidden);

    const result = buildFinancialSummarySearch(request);
    if ('response' in result) return result.response;

    return proxyBackendRequest(request, '/reports/financial-summary', {
        search: result.search,
        noStore: true,
    });
}

export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const HEAD = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
