import { proxyBackendRequest } from '@/server/backend/api-client';
import { requireRole } from '@/server/auth/requireRole';
import { validateJsonBody, validationErrorResponse } from '@/server/validation/validateRequest';
import { expenseBaseSchema } from '@/features/expenses/validation/expenseValidation';
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '@/features/expenses/types';
import { isRealCalendarDate } from '@/shared/utils/date';

const noStore = (response: Response) => {
    response.headers.set('cache-control', 'no-store');
    return response;
};

const buildListSearch = (request: Request) => {
    const url = new URL(request.url);
    const params = new URLSearchParams();
    const category = url.searchParams.get('category')?.trim();
    if (category && EXPENSE_CATEGORIES.includes(category as ExpenseCategory)) {
        params.set('category', category);
    }

    const from = url.searchParams.get('from')?.trim();
    const to = url.searchParams.get('to')?.trim();
    if (url.searchParams.has('from') || url.searchParams.has('to')) {
        if (
            !isRealCalendarDate(from)
            || !isRealCalendarDate(to)
            || from > to
        ) {
            const errors: Record<string, string[]> = {};
            if (!isRealCalendarDate(from)) errors.from = ['finance.errors.dateInvalid'];
            if (!isRealCalendarDate(to)) errors.to = ['finance.errors.dateInvalid'];
            if (isRealCalendarDate(from) && isRealCalendarDate(to) && from > to) {
                errors.from = ['finance.errors.dateRangeInvalid'];
            }
            return {
                response: noStore(validationErrorResponse(errors)),
            };
        }
        params.set('from', from);
        params.set('to', to);
    }

    if (url.searchParams.has('page')) {
        const pageText = url.searchParams.get('page')?.trim() ?? '';
        if (!/^\d+$/.test(pageText) || Number(pageText) < 1 || !Number.isSafeInteger(Number(pageText))) {
            return {
                response: noStore(validationErrorResponse({
                    page: ['finance.errors.pageInvalid'],
                })),
            };
        }
        const page = Number(pageText);
        if (page !== 1) params.set('page', String(page));
    }

    const search = params.size ? `?${params.toString()}` : '';
    return { search };
};

export async function GET(request: Request) {
    const forbidden = await requireRole(['owner']);
    if (forbidden) return noStore(forbidden);

    const result = buildListSearch(request);
    if (result.response) return result.response;
    return proxyBackendRequest(request, '/expenses', { search: result.search, noStore: true });
}

export async function POST(request: Request) {
    const forbidden = await requireRole(['owner']);
    if (forbidden) return noStore(forbidden);

    const { data, response } = await validateJsonBody(request, expenseBaseSchema);
    if (response) return noStore(response);

    return proxyBackendRequest(request, '/expenses', { body: data, noStore: true });
}

export function PUT() {
    return noStore(new Response(null, { status: 405, headers: { Allow: '' } }));
}

export function PATCH() {
    return noStore(new Response(null, { status: 405, headers: { Allow: '' } }));
}

export function DELETE() {
    return noStore(new Response(null, { status: 405, headers: { Allow: '' } }));
}
