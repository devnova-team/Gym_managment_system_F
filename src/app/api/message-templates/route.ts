import { methodNotAllowed, noStoreResponse } from '@/server/backend/routeResponses';
import { proxyBackendRequest } from '@/server/backend/api-client';
import { requireRole } from '@/server/auth/requireRole';
import { validationErrorResponse } from '@/server/validation/validateRequest';

const ALLOWED_CATEGORIES = new Set(['new', 'inactive', 'expiring', 'expired']);
const MAX_TEMPLATE_LENGTH = 5000;

export async function GET(request: Request) {
    const forbidden = await requireRole(['owner', 'receptionist', 'trainer']);
    if (forbidden) return noStoreResponse(forbidden);

    return proxyBackendRequest(request, '/message-templates', {
        search: '',
        noStore: true,
    });
}

export async function PUT(request: Request) {
    const forbidden = await requireRole(['owner']);
    if (forbidden) return noStoreResponse(forbidden);

    let body: Record<string, unknown>;
    try {
        const parsed = await request.json();
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return noStoreResponse(validationErrorResponse({
                category: ['communication.errors.invalidPayload'],
            }));
        }
        body = parsed as Record<string, unknown>;
    } catch {
        return noStoreResponse(validationErrorResponse({
            category: ['communication.errors.invalidJson'],
        }));
    }

    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const templateText = typeof body.template_text === 'string' ? body.template_text.trim() : '';

    const errors: Record<string, string[]> = {};
    if (!ALLOWED_CATEGORIES.has(category)) {
        errors.category = ['The selected category is invalid.'];
    }
    if (!templateText) {
        errors.template_text = ['The template text field is required.'];
    } else if (templateText.length > MAX_TEMPLATE_LENGTH) {
        errors.template_text = [`The template text must not exceed ${MAX_TEMPLATE_LENGTH} characters.`];
    }

    if (Object.keys(errors).length > 0) {
        return noStoreResponse(validationErrorResponse(errors));
    }

    return proxyBackendRequest(request, '/message-templates', {
        method: 'PUT',
        body: {
            category,
            template_text: templateText,
        },
        noStore: true,
    });
}

export const POST = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const HEAD = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
