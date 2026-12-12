import { describe, expect, it, vi } from 'vitest';
import {
    parseMessageTemplates,
    parseSegmentedMembers,
} from '@/features/communication/api/communicationQueries';
import {
    TEMPLATE_MAX_LENGTH,
    validateTemplateInput,
} from '@/features/communication/validation/templateValidation';
import { templateChanged } from '@/shared/api/invalidation';

describe('parseSegmentedMembers', () => {
    it('parses all four segments including null whatsapp_url', () => {
        const parsed = parseSegmentedMembers({
            new: [
                {
                    id: 9,
                    name: 'Test New Member',
                    phone: '01012345001',
                    email: null,
                    category: 'new',
                    subscription_end_date: '2026-11-01',
                    last_attendance: null,
                    message: 'Hello Test New Member!',
                    whatsapp_url: null,
                },
            ],
            inactive: [],
            expiring: [],
            expired: [],
        });

        expect(parsed.new).toHaveLength(1);
        expect(parsed.new[0].whatsapp_url).toBeNull();
        expect(parsed.inactive).toEqual([]);
        expect(parsed.expiring).toEqual([]);
        expect(parsed.expired).toEqual([]);
    });

    it('throws when a required segment key is missing', () => {
        expect(() => parseSegmentedMembers({ new: [] })).toThrow();
    });
});

describe('parseMessageTemplates', () => {
    it('parses valid templates array', () => {
        const templates = parseMessageTemplates({
            templates: [
                { id: 5, category: 'new', template_text: 'Hi {{name}}!' },
                { id: 6, category: 'inactive', template_text: 'Miss you {{name}}!' },
            ],
        });
        expect(templates).toHaveLength(2);
        expect(templates[0].category).toBe('new');
    });

    it('throws on invalid category', () => {
        expect(() =>
            parseMessageTemplates({
                templates: [{ id: 1, category: 'vip', template_text: 'Hi' }],
            }),
        ).toThrow();
    });
});

describe('validateTemplateInput', () => {
    it('rejects empty and over-limit templates', () => {
        expect(validateTemplateInput('new', '   ').valid).toBe(false);
        expect(validateTemplateInput('new', 'a'.repeat(TEMPLATE_MAX_LENGTH + 1)).valid).toBe(false);
        expect(validateTemplateInput('invalid', 'hello').valid).toBe(false);
    });

    it('accepts valid category and trimmed template_text', () => {
        const res = validateTemplateInput('expiring', '  Hi {{name}}  ');
        expect(res).toEqual({
            valid: true,
            category: 'expiring',
            template_text: 'Hi {{name}}',
        });
    });
});

describe('templateChanged invalidation', () => {
    it('invalidates both templates and segmented-members queries', async () => {
        const invalidateQueries = vi.fn().mockResolvedValue(undefined);
        await templateChanged({ invalidateQueries } as never);

        expect(invalidateQueries).toHaveBeenCalledTimes(2);
        expect(invalidateQueries).toHaveBeenCalledWith(
            expect.objectContaining({ queryKey: ['communication', 'templates'] }),
        );
        expect(invalidateQueries).toHaveBeenCalledWith(
            expect.objectContaining({ queryKey: ['communication', 'segmented-members'] }),
        );
    });
});
