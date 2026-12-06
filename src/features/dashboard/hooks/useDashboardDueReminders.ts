'use client';

import { useQuery } from '@tanstack/react-query';
import useAuth from '@/features/auth/hooks/useAuth';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { dashboardDueRemindersQueryOptions } from '@/features/dashboard/api/dashboardQueries';
import { useDashboardNow } from '@/features/dashboard/hooks/useDashboardClock';
import { todayInCairo } from '@/shared/utils/date';

export const useDashboardDueReminders = () => {
    const { isReady } = useAuth();
    const { can } = usePermissions();
    const now = useDashboardNow();
    const enabled = isReady && can('viewDashboardReminders');
    const query = useQuery({
        ...dashboardDueRemindersQueryOptions(todayInCairo(now)),
        enabled,
    });

    return query;
};
