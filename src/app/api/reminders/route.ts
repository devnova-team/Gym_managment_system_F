import { methodNotAllowed, noStoreResponse } from '@/server/backend/routeResponses';
import { proxyBackendRequest } from '@/server/backend/api-client';
import { requireRole } from '@/server/auth/requireRole';
import { validationErrorResponse } from '@/server/validation/validateRequest';
import { isRealCalendarDate } from '@/shared/utils/date';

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

export async function POST(request: Request) {
    const forbidden = await requireRole(['owner']);
    if (forbidden) return noStoreResponse(forbidden);

    let body: Record<string, unknown>;
    try {
        const parsed = await request.json();
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return noStoreResponse(validationErrorResponse({
                title: ['reminders.errors.titleRequired'],
            }));
        }
        body = parsed as Record<string, unknown>;
    } catch {
        return noStoreResponse(validationErrorResponse({
            title: ['reminders.errors.invalidJson'],
        }));
    }

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const dueDate = typeof body.due_date === 'string' ? body.due_date.trim() : '';
    const reminderNote = body.reminder_note === null || body.reminder_note === undefined
        ? null
        : typeof body.reminder_note === 'string'
            ? body.reminder_note.trim() || null
            : null;

    const errors: Record<string, string[]> = {};
    if (!title) errors.title = ['reminders.errors.titleRequired'];
    if (!isRealCalendarDate(dueDate)) errors.due_date = ['reminders.errors.dueDateInvalid'];
    if (Object.keys(errors).length > 0) {
        return noStoreResponse(validationErrorResponse(errors));
    }

    return proxyBackendRequest(request, '/reminders', {
        method: 'POST',
        body: {
            title,
            due_date: dueDate,
            ...(reminderNote !== null ? { reminder_note: reminderNote } : {}),
        },
        noStore: true,
    });
}

export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const HEAD = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
