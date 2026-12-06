import { queryOptions } from '@tanstack/react-query';
import { financialSummaryQueryOptions } from '@/features/reports/api/reportsQueries';
import { dueRemindersQueryOptions } from '@/features/reminders/api/remindersQueries';
import { isRealCalendarDate, todayInCairo } from '@/shared/utils/date';
import {
    getFinancialPeriodRange,
    type FinancialPeriod,
} from '@/features/dashboard/domain/financialPeriods';
import type {
    AttendanceTrendEntry,
    DashboardSegmentation,
    DashboardStatsResponse,
} from '@/features/dashboard/types';
import { ApiError, apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';
import {
    ApiResponseEnvelopeError,
    isApiRecord,
    unwrapApiEnvelope,
} from '@/shared/api/responseEnvelope';

const DASHBOARD_STATS_STALE_TIME = 30 * 60 * 1000;
const DASHBOARD_STATS_GC_TIME = 60 * 60 * 1000;
const DASHBOARD_REMINDERS_GC_TIME = 30 * 60 * 1000;
const FINANCIAL_SUMMARY_GC_TIME = 2 * 60 * 60 * 1000;

function parseDashboardStats(data: unknown): DashboardStatsResponse {
    const endpoint = '/dashboard/stats';
    if (!isApiRecord(data)) {
        throw new ApiResponseEnvelopeError(endpoint, 'data must be an object.');
    }

    const readCount = (value: unknown, field: string) => {
        if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
            throw new ApiResponseEnvelopeError(endpoint, `data.${field} must be a non-negative integer.`);
        }
        return value;
    };

    const segmentationData = data.segmentation;
    if (!isApiRecord(segmentationData)) {
        throw new ApiResponseEnvelopeError(endpoint, 'data.segmentation must be an object.');
    }
    const segmentation: DashboardSegmentation = {
        new: readCount(segmentationData.new, 'segmentation.new'),
        inactive: readCount(segmentationData.inactive, 'segmentation.inactive'),
        expiring: readCount(segmentationData.expiring, 'segmentation.expiring'),
        expired: readCount(segmentationData.expired, 'segmentation.expired'),
    };

    if (!Array.isArray(data.attendance_trend)) {
        throw new ApiResponseEnvelopeError(endpoint, 'data.attendance_trend must be an array.');
    }
    const attendance_trend = data.attendance_trend.map((entry, index): AttendanceTrendEntry => {
        if (!isApiRecord(entry) || !isRealCalendarDate(entry.date)) {
            throw new ApiResponseEnvelopeError(endpoint, `data.attendance_trend[${index}].date must be a calendar date.`);
        }
        return {
            date: entry.date,
            total: readCount(entry.total, `attendance_trend[${index}].total`),
        };
    });

    return {
        active_members: readCount(data.active_members, 'active_members'),
        today_attendance: readCount(data.today_attendance, 'today_attendance'),
        segmentation,
        attendance_trend,
    };
}

export const shouldRetryDashboardQuery = (failureCount: number, error: unknown) =>
    error instanceof ApiError
    && error.status >= 500
    && error.status < 600
    && failureCount < 1;

export const dashboardKeys = {
    all: queryKeys.dashboard,
    statsRoot: [...queryKeys.dashboard, 'stats'] as const,
    stats: (day: string) => [...queryKeys.dashboard, 'stats', { day }] as const,
};

export const dashboardStatsQueryOptions = (day: string = todayInCairo()) => queryOptions({
    queryKey: dashboardKeys.stats(day),
    queryFn: async ({ signal }): Promise<DashboardStatsResponse> => {
        const response = await apiRequest('/dashboard/stats', { signal });
        return unwrapApiEnvelope(response, '/dashboard/stats', parseDashboardStats);
    },
    retry: shouldRetryDashboardQuery,
    staleTime: DASHBOARD_STATS_STALE_TIME,
    gcTime: DASHBOARD_STATS_GC_TIME,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
});

export const dashboardFinancialSummaryQueryOptions = (
    period: FinancialPeriod = 'month',
    now: Date = new Date(),
) => ({
    ...financialSummaryQueryOptions(
        getFinancialPeriodRange(period, now),
        { gcTime: FINANCIAL_SUMMARY_GC_TIME },
    ),
    retry: shouldRetryDashboardQuery,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
});

export const dashboardFinancialRangeQueryOptions = (range: { from: string; to: string }) =>
    ({
        ...financialSummaryQueryOptions(range, { gcTime: FINANCIAL_SUMMARY_GC_TIME }),
        retry: shouldRetryDashboardQuery,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

export const dashboardDueRemindersQueryOptions = (day: string = todayInCairo()) =>
    ({
        ...dueRemindersQueryOptions(day, { gcTime: DASHBOARD_REMINDERS_GC_TIME }),
        retry: shouldRetryDashboardQuery,
    });

export async function prefetchDashboard(
    queryClient: import('@tanstack/react-query').QueryClient,
    role: string | null | undefined,
    now: Date = new Date(),
) {
    if (role !== 'owner' && role !== 'receptionist') return;

    const requests = [queryClient.prefetchQuery(dashboardStatsQueryOptions(todayInCairo(now)))];
    if (role === 'owner') {
        requests.push(
            queryClient.prefetchQuery(dashboardFinancialSummaryQueryOptions('month', now)),
            queryClient.prefetchQuery(dashboardDueRemindersQueryOptions(todayInCairo(now))),
        );
    }

    await Promise.all(requests);
}
