'use client';

import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@/shared/api/httpClient';
import useAuth from '@/features/auth/hooks/useAuth';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import {
    dashboardFinancialSummaryQueryOptions,
} from '@/features/dashboard/api/dashboardQueries';
import { buildFinancialViewModel } from '@/features/dashboard/domain/financial';
import { useDashboardNow } from '@/features/dashboard/hooks/useDashboardClock';
import type { FinancialPeriod } from '@/features/dashboard/domain/financialPeriods';
import type { DashboardFinancialSummary } from '@/features/dashboard/types';

const useFinancialSummary = (period: FinancialPeriod) => {
    const { isReady } = useAuth();
    const { can } = usePermissions();
    const now = useDashboardNow();
    const enabled = isReady && can('viewDashboardFinance');
    const query = useQuery({
        ...dashboardFinancialSummaryQueryOptions(period, now),
        enabled,
        select: (summary: DashboardFinancialSummary) => buildFinancialViewModel(summary),
    });

    return query;
};

export const useDashboardFinancialSummary = (period: FinancialPeriod = 'month') =>
    useFinancialSummary(period);

export const useDashboardFinancialMonth = () => useFinancialSummary('month');

export const isDashboardFinanceForbidden = (error: unknown) =>
    error instanceof ApiError && error.status === 403;
