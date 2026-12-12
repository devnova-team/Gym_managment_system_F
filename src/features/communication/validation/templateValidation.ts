import { SEGMENT_CATEGORIES, type SegmentCategory } from '@/features/communication/types';

export const TEMPLATE_MAX_LENGTH = 5000;
export const TEMPLATE_PLACEHOLDERS = ['{{name}}', '{{gym_name}}', '{{end_date}}'] as const;

export function validateTemplateInput(
    category: string,
    templateText: string,
): { valid: true; category: SegmentCategory; template_text: string } | { valid: false; error: string } {
    if (!SEGMENT_CATEGORIES.includes(category as SegmentCategory)) {
        return { valid: false, error: 'Invalid template category.' };
    }
    const trimmed = templateText.trim();
    if (!trimmed) {
        return { valid: false, error: 'Template text is required.' };
    }
    if (trimmed.length > TEMPLATE_MAX_LENGTH) {
        return { valid: false, error: `Template text must not exceed ${TEMPLATE_MAX_LENGTH} characters.` };
    }
    return {
        valid: true,
        category: category as SegmentCategory,
        template_text: trimmed,
    };
}
