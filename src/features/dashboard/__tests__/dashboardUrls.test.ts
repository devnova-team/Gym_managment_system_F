import { describe, expect, it } from 'vitest';
import {
    DASHBOARD_EXPENSES_URL,
    DASHBOARD_REMINDERS_URL,
    dashboardSegmentUrl,
    validateWhatsAppUrl,
} from '@/features/dashboard/domain/urls';

describe('dashboard CTA URLs', () => {
    it.each([
        ['new', '/dashboard/communication?segment=new'],
        ['inactive', '/dashboard/communication?segment=inactive'],
        ['expiring', '/dashboard/communication?segment=expiring'],
        ['expired', '/dashboard/communication?segment=expired'],
    ] as const)('builds the %s member segment target', (segment, expected) => {
        expect(dashboardSegmentUrl(segment)).toBe(expected);
    });

    it('exposes fixed reminder and expenses targets', () => {
        expect(DASHBOARD_REMINDERS_URL).toBe('/dashboard/reminders');
        expect(DASHBOARD_EXPENSES_URL).toBe('/dashboard/expenses');
    });
});

describe('validateWhatsAppUrl', () => {
    it.each([
        ['https://wa.me/201234567890', 'https://wa.me/201234567890'],
        ['https://wa.me/201234567890?text=hello', 'https://wa.me/201234567890?text=hello'],
        ['javascript:alert(1)', null],
        ['http://wa.me/201234567890', null],
        ['https://example.com/201234567890', null],
        ['https://wa.me.evil.com/201234567890', null],
        ['https://evil@wa.me/201234567890', null],
        ['', null],
        [null, null],
        [undefined, null],
    ])('validates %s', (value, expected) => {
        expect(validateWhatsAppUrl(value)).toBe(expected);
    });
});
