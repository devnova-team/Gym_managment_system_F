import { describe, expect, it } from 'vitest';
import {
    getFinancialPeriodRange,
    normalizeFinancialDateRange,
    getCalendarMonthOffset,
} from '@/features/dashboard/domain/financialPeriods';
import { nextCairoMidnight } from '@/shared/utils/date';

describe('financial period ranges', () => {
    it('normalizes Today, This Week (Saturday start), and full This Month bounds', () => {
        const now = new Date('2026-05-06T14:00:00Z');

        expect(getFinancialPeriodRange('today', now)).toEqual({
            from: '2026-05-06',
            to: '2026-05-06',
        });
        expect(getFinancialPeriodRange('week', now)).toEqual({
            from: '2026-05-02',
            to: '2026-05-06',
        });
        expect(getFinancialPeriodRange('month', now)).toEqual({
            from: '2026-05-01',
            to: '2026-05-31',
        });
    });

    it('moves to the Saturday week boundary at Cairo midnight', () => {
        expect(getFinancialPeriodRange('week', new Date('2026-01-02T21:59:00Z'))).toEqual({
            from: '2025-12-27',
            to: '2026-01-02',
        });
        expect(getFinancialPeriodRange('week', new Date('2026-01-02T22:00:00Z'))).toEqual({
            from: '2026-01-03',
            to: '2026-01-03',
        });
    });

    it('uses the next Cairo day at midnight, including month rollover', () => {
        expect(getFinancialPeriodRange('month', new Date('2026-12-31T22:00:00Z'))).toEqual({
            from: '2027-01-01',
            to: '2027-01-31',
        });
    });

    it('calculates the next Cairo midnight across winter and summer UTC offsets', () => {
        expect(nextCairoMidnight(new Date('2026-01-03T21:59:59Z')).toISOString())
            .toBe('2026-01-03T22:00:00.000Z');
        expect(nextCairoMidnight(new Date('2026-06-07T20:59:59Z')).toISOString())
            .toBe('2026-06-07T21:00:00.000Z');
    });

    it('offsets calendar months in Cairo time', () => {
        expect(getCalendarMonthOffset(new Date('2026-01-31T22:00:00Z'), -1)).toBe('2026-01');
        expect(getCalendarMonthOffset(new Date('2026-01-31T22:00:00Z'), 0)).toBe('2026-02');
    });

    it('rejects invalid date ranges rather than normalizing silently', () => {
        expect(() => normalizeFinancialDateRange({
            from: '2026-02-30',
            to: '2026-03-01',
        })).toThrow(RangeError);
        expect(() => normalizeFinancialDateRange({
            from: '2026-03-02',
            to: '2026-03-01',
        })).toThrow(RangeError);
    });
});
