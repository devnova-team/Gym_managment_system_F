'use client';

import { useQuery } from '@tanstack/react-query';
import { dashboardFinancialRangeQueryOptions } from '@/features/dashboard/api/dashboardQueries';
import { buildFinancialViewModel } from '@/features/dashboard/domain/financial';
import { getCalendarMonthOffset } from '@/features/dashboard/domain/financialPeriods';
import { useDashboardNow } from '@/features/dashboard/hooks/useDashboardClock';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { firstDayOfMonth, lastDayOfMonth } from '@/shared/utils/date';
import type { DashboardFinancialSummary } from '@/features/dashboard/types';

export const useDashboardPreviousMonth = () => {
    const now = useDashboardNow();
    const { isOwner } = usePermissions();
    const month = getCalendarMonthOffset(now, -1);
    const query = useQuery({
        ...dashboardFinancialRangeQueryOptions({
            from: firstDayOfMonth(month),
            to: lastDayOfMonth(month),
        }),
        enabled: false,
        select: (summary: DashboardFinancialSummary) => buildFinancialViewModel(summary),
    });

    return {
        status: isOwner && query.data ? 'loaded' as const : 'not-loaded' as const,
        data: isOwner ? query.data : undefined,
        updatedAt: query.dataUpdatedAt ? new Date(query.dataUpdatedAt) : null,
    };
};
