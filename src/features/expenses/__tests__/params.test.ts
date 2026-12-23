import { describe, expect, it } from 'vitest';
import { normalizeExpenseListParams, normalizeExpensePeriod } from '@/features/expenses/utils/params';
import { resolveExpensePeriod } from '@/features/expenses/utils/period';

describe('expense parameter normalisation', () => {
    it('normalises categories, pages and valid ranges deterministically', () => {
        expect(normalizeExpenseListParams({ category: 'rent ', page: '2' })).toEqual({
            category: 'rent',
            page: 2,
        });
        expect(normalizeExpenseListParams({ category: 'RENT', page: '1' })).toEqual({});
        expect(normalizeExpenseListParams({ page: 'abc' })).toEqual({});
        expect(normalizeExpenseListParams({ page: '-1' })).toEqual({});
        expect(normalizeExpenseListParams({ page: '0' })).toEqual({});
        expect(normalizeExpenseListParams({ page: '2.5' })).toEqual({});
    });

    it('drops invalid date ranges and from > to', () => {
        expect(normalizeExpenseListParams({ from: '2026-02-30', to: '2026-03-01' })).toEqual({});
        expect(normalizeExpenseListParams({ from: '2026-04-01', to: '2026-03-01' })).toEqual({});
        expect(normalizeExpenseListParams({ from: '2026-03-01', to: '2026-03-31' })).toEqual({
            from: '2026-03-01',
            to: '2026-03-31',
        });
    });

    it('normalises periods and resolves calendar boundaries', () => {
        const now = new Date('2026-11-01T12:00:00Z');
        expect(normalizeExpensePeriod({ period: 'quarter', year: '2026', value: '4' }, now)).toEqual({
            type: 'quarter', year: 2026, value: 4,
        });
        expect(resolveExpensePeriod({ type: 'quarter', year: 2026, value: 1 })).toEqual({
            months: ['2026-01', '2026-02', '2026-03'],
            from: '2026-01-01',
            to: '2026-03-31',
        });
        expect(resolveExpensePeriod({ type: 'half', year: 2028, value: 2 })).toEqual({
            months: ['2028-07', '2028-08', '2028-09', '2028-10', '2028-11', '2028-12'],
            from: '2028-07-01',
            to: '2028-12-31',
        });
        expect(resolveExpensePeriod({ type: 'year', year: 2028 })).toMatchObject({
            from: '2028-01-01',
            to: '2028-12-31',
        });
        expect(normalizeExpensePeriod({ period: 'foo', year: '1800', value: '13' }, now)).toEqual({
            type: 'month', year: 2026, value: 11,
        });
    });
});
