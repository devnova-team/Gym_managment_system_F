import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';

export const reportKeys = {
    all: queryKeys.reports,
    financialSummary: (params: Record<string, unknown> = {}) => [...queryKeys.reports, 'financial-summary', params] as const,
};

export const useFinancialSummaryQuery = (params: Record<string, unknown> = {}) => useQuery({
    queryKey: reportKeys.financialSummary(params),
    queryFn: ({ signal }) => apiRequest('/reports/financial-summary', { params, signal }),
});
