'use client';

import { useQueries } from '@tanstack/react-query';
import { dashboardFinancialRangeQueryOptions } from '@/features/dashboard/api/dashboardQueries';
import { buildFinancialViewModel } from '@/features/dashboard/domain/financial';
import { getCalendarMonthOffset } from '@/features/dashboard/domain/financialPeriods';
import { useDashboardNow } from '@/features/dashboard/hooks/useDashboardClock';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { ApiError } from '@/shared/api/httpClient';
import { firstDayOfMonth, lastDayOfMonth } from '@/shared/utils/date';
import type { DashboardFinancialSummary } from '@/features/dashboard/types';

export const useDashboardFinancialHistory = () => {
    const now = useDashboardNow();
    const { isOwner } = usePermissions();
    const months = Array.from({ length: 6 }, (_, index) =>
        getCalendarMonthOffset(now, index - 5),
    );
    const queries = useQueries({
        queries: months.map((month) => ({
            ...dashboardFinancialRangeQueryOptions({
                from: firstDayOfMonth(month),
                to: lastDayOfMonth(month),
            }),
            enabled: false,
            select: (summary: DashboardFinancialSummary) => buildFinancialViewModel(summary),
        })),
    });

    return months.map((month, index) => ({
        month,
        status: isOwner && queries[index].data
            ? 'loaded' as const
            : isOwner && queries[index].error instanceof ApiError && queries[index].error.status === 403
                ? 'forbidden' as const
                : 'not-loaded' as const,
        data: isOwner ? queries[index].data : undefined,
        updatedAt: isOwner && queries[index].dataUpdatedAt
            ? new Date(queries[index].dataUpdatedAt)
            : null,
    }));
};
