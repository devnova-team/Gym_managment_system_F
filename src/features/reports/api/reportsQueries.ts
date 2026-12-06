import { queryOptions, useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';
import { decimalStringToMinorUnits } from '@/shared/utils/money';
import { isRealCalendarDate } from '@/shared/utils/date';
import {
    ApiResponseEnvelopeError,
    isApiRecord,
    unwrapApiEnvelope,
} from '@/shared/api/responseEnvelope';

export type FinancialSummaryRange = {
    from: string;
    to: string;
};

type FinancialSummaryResponse = {
    subscription_revenue: string;
    store_revenue: string;
    total_revenue: string;
    total_expenses: string;
    net_profit: string;
};

function parseFinancialSummary(data: unknown): FinancialSummaryResponse {
    const endpoint = '/reports/financial-summary';
    if (!isApiRecord(data)) {
        throw new ApiResponseEnvelopeError(endpoint, 'data must be an object.');
    }

    const readMoney = (value: unknown, field: string, signed = false) => {
        if (typeof value !== 'string') {
            throw new ApiResponseEnvelopeError(endpoint, `data.${field} must be a valid decimal string.`);
        }
        const unsigned = signed && value.startsWith('-') ? value.slice(1) : value;
        if (decimalStringToMinorUnits(unsigned) === null) {
            throw new ApiResponseEnvelopeError(endpoint, `data.${field} must be a valid decimal string.`);
        }
        return value;
    };

    return {
        subscription_revenue: readMoney(data.subscription_revenue, 'subscription_revenue'),
        store_revenue: readMoney(data.store_revenue, 'store_revenue'),
        total_revenue: readMoney(data.total_revenue, 'total_revenue'),
        total_expenses: readMoney(data.total_expenses, 'total_expenses'),
        net_profit: readMoney(data.net_profit, 'net_profit', true),
    };
}

const normalizeFinancialSummaryRange = (range: FinancialSummaryRange): FinancialSummaryRange => {
    if (
        !isRealCalendarDate(range.from)
        || !isRealCalendarDate(range.to)
        || range.from > range.to
    ) {
        throw new RangeError('Financial summary range must contain real dates with from <= to.');
    }
    return { from: range.from, to: range.to };
};

export const reportKeys = {
    all: queryKeys.reports,
    financialSummaryRoot: [...queryKeys.reports, 'financial-summary'] as const,
    financialSummary: (params: FinancialSummaryRange) => [
        ...queryKeys.reports,
        'financial-summary',
        normalizeFinancialSummaryRange(params),
    ] as const,
};

export const financialSummaryQueryOptions = (
    range: FinancialSummaryRange,
    options: { enabled?: boolean; gcTime?: number } = {},
) => {
    const params = normalizeFinancialSummaryRange(range);
    return queryOptions({
        queryKey: reportKeys.financialSummary(params),
        queryFn: async ({ signal }) => unwrapApiEnvelope(
            await apiRequest('/reports/financial-summary', { params, signal }),
            '/reports/financial-summary',
            parseFinancialSummary,
        ),
        staleTime: Infinity,
        gcTime: options.gcTime ?? 2 * 60 * 60 * 1000,
        enabled: options.enabled,
    });
};

export const useFinancialSummaryQuery = (
    range: FinancialSummaryRange,
    options: { enabled?: boolean } = {},
) => useQuery(financialSummaryQueryOptions(range, options));
