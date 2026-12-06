import { decimalStringToMinorUnits } from '@/shared/utils/money';
import type { DashboardFinancialSummary } from '@/features/dashboard/types';

export type FinancialField = keyof DashboardFinancialSummary;

export type FinancialViewModel =
    | {
        status: 'valid';
        revenue: {
            subscriptions: bigint;
            store: bigint;
            total: bigint;
        };
        expenses: bigint;
        netProfit: bigint;
        netProfitSign: 'positive' | 'negative' | 'zero';
    }
    | {
        status: 'invalid';
        field: FinancialField;
    };

function parseUnsignedMoney(value: unknown) {
    return decimalStringToMinorUnits(value);
}

function parseSignedMoney(value: unknown) {
    if (typeof value !== 'string') return null;
    const negative = value.startsWith('-');
    const unsignedValue = negative ? value.slice(1) : value;
    const amount = parseUnsignedMoney(unsignedValue);
    if (amount === null) return null;
    return negative ? -amount : amount;
}

export function buildFinancialViewModel(summary: DashboardFinancialSummary): FinancialViewModel {
    const subscriptions = parseUnsignedMoney(summary.subscription_revenue);
    if (subscriptions === null) return { status: 'invalid', field: 'subscription_revenue' };

    const store = parseUnsignedMoney(summary.store_revenue);
    if (store === null) return { status: 'invalid', field: 'store_revenue' };

    const total = parseUnsignedMoney(summary.total_revenue);
    if (total === null) return { status: 'invalid', field: 'total_revenue' };

    const expenses = parseUnsignedMoney(summary.total_expenses);
    if (expenses === null) return { status: 'invalid', field: 'total_expenses' };

    const netProfit = parseSignedMoney(summary.net_profit);
    if (netProfit === null) return { status: 'invalid', field: 'net_profit' };

    return {
        status: 'valid',
        revenue: { subscriptions, store, total },
        expenses,
        netProfit,
        netProfitSign: netProfit < 0n ? 'negative' : netProfit > 0n ? 'positive' : 'zero',
    };
}
