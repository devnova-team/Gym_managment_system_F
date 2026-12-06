import { proxyBackendRequest } from '@/server/backend/api-client';
import { requireRole } from '@/server/auth/requireRole';
import { validationErrorResponse } from '@/server/validation/validateRequest';
import { expenseMonthSchema } from '@/features/expenses/validation/expenseValidation';

const noStore = (response: Response) => {
    response.headers.set('cache-control', 'no-store');
    return response;
};

export async function GET(request: Request) {
    const forbidden = await requireRole(['owner']);
    if (forbidden) return noStore(forbidden);

    const month = new URL(request.url).searchParams.get('month')?.trim();
    if (!month || !(await expenseMonthSchema.isValid(month))) {
        return noStore(validationErrorResponse({
            month: ['finance.errors.monthInvalid'],
        }));
    }

    return proxyBackendRequest(request, '/expenses/monthly-summary', {
        search: `?month=${encodeURIComponent(month)}`,
        noStore: true,
    });
}

export function POST() {
    return noStore(new Response(null, { status: 405, headers: { Allow: '' } }));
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
