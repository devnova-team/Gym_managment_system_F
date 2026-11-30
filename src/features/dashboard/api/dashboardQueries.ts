import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';

export const dashboardKeys = {
    all: queryKeys.dashboard,
    stats: (params: Record<string, unknown> = {}) => [...queryKeys.dashboard, 'stats', params] as const,
};

export const useDashboardStatsQuery = (params: Record<string, unknown> = {}) => useQuery({
    queryKey: dashboardKeys.stats(params),
    queryFn: ({ signal }) => apiRequest('/dashboard/stats', { params, signal }),
});
