'use client';

import { useCallback } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import useAuth from '@/features/auth/hooks/useAuth';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import {
    dashboardDueRemindersQueryOptions,
    dashboardFinancialSummaryQueryOptions,
    dashboardStatsQueryOptions,
} from '@/features/dashboard/api/dashboardQueries';
import { useDashboardNow } from '@/features/dashboard/hooks/useDashboardClock';
import { todayInCairo } from '@/shared/utils/date';

export const useDashboardRefresh = () => {
    const queryClient = useQueryClient();
    const { isReady } = useAuth();
    const { role } = usePermissions();
    const now = useDashboardNow();

    return useCallback(async () => {
        if (!isReady || (role !== 'owner' && role !== 'receptionist')) return;

        const keys: QueryKey[] = [
            dashboardStatsQueryOptions(todayInCairo(now)).queryKey,
        ];
        if (role === 'owner') {
            keys.push(
                dashboardFinancialSummaryQueryOptions('month', now).queryKey,
                dashboardDueRemindersQueryOptions(todayInCairo(now)).queryKey,
            );
        }

        const uniqueKeys = new Map(
            keys.map((queryKey) => [JSON.stringify(queryKey), queryKey]),
        );
        await Promise.all([...uniqueKeys.values()].map((queryKey) =>
            queryClient.refetchQueries({
                queryKey,
                exact: true,
                type: 'active',
            }),
        ));
    }, [isReady, now, queryClient, role]);
};
