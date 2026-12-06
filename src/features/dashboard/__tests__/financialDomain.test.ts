import { describe, expect, it } from 'vitest';
import {
    buildFinancialViewModel,
    type FinancialField,
} from '@/features/dashboard/domain/financial';
import type { DashboardFinancialSummary } from '@/features/dashboard/types';

const summary: DashboardFinancialSummary = {
    subscription_revenue: '123456789012345.67',
    store_revenue: '22.30',
    total_revenue: '123456789012367.97',
    total_expenses: '100.05',
    net_profit: '123456789012267.92',
};

describe('buildFinancialViewModel', () => {
    it('parses exact minor units without floating-point arithmetic', () => {
        expect(buildFinancialViewModel(summary)).toEqual({
            status: 'valid',
            revenue: {
                subscriptions: 12345678901234567n,
                store: 2230n,
                total: 12345678901236797n,
            },
            expenses: 10005n,
            netProfit: 12345678901226792n,
            netProfitSign: 'positive',
        });
    });

    it('supports negative net profit and zero', () => {
        expect(buildFinancialViewModel({ ...summary, net_profit: '-0.01' })).toMatchObject({
            status: 'valid',
            netProfit: -1n,
            netProfitSign: 'negative',
        });
        expect(buildFinancialViewModel({ ...summary, net_profit: '-0.00' })).toMatchObject({
            status: 'valid',
            netProfit: 0n,
            netProfitSign: 'zero',
        });
    });

    it.each([
        ['subscription_revenue', '1.001'],
        ['store_revenue', '-1.00'],
        ['total_revenue', 'NaN'],
        ['total_expenses', '1e3'],
        ['net_profit', '--1.00'],
        ['net_profit', '1.001'],
    ] as Array<[FinancialField, string]>)('returns a typed invalid result for malformed %s', (field, value) => {
        expect(buildFinancialViewModel({ ...summary, [field]: value })).toEqual({
            status: 'invalid',
            field,
        });
    });
});
