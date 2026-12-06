'use client';

import { useMemo } from 'react';
import { useDashboardDueReminders } from '@/features/dashboard/hooks/useDashboardDueReminders';
import { useDashboardFinancialMonth } from '@/features/dashboard/hooks/useDashboardFinancial';
import { useDashboardNow } from '@/features/dashboard/hooks/useDashboardClock';
import { useDashboardStats } from '@/features/dashboard/hooks/useDashboardStats';
import { rankPriorities } from '@/features/dashboard/domain/priorities/rankPriorities';
import { usePermissions } from '@/features/auth/hooks/usePermissions';

export const useDashboardPriorities = () => {
    const { role } = usePermissions();
    const stats = useDashboardStats();
    const financialMonth = useDashboardFinancialMonth();
    const reminders = useDashboardDueReminders();
    const now = useDashboardNow();

    return useMemo(() => {
        if (role !== 'owner' && role !== 'receptionist') {
            return {
                status: 'partial' as const,
                priorities: [],
                hasUnavailableChecks: true,
            };
        }

        return rankPriorities({
            role,
            stats: stats.isSuccess && !stats.isError ? stats.data : null,
            financialMonth: financialMonth.isSuccess && !financialMonth.isError
                ? financialMonth.data
                : null,
            reminders: reminders.isSuccess && !reminders.isError
                ? reminders.data
                : null,
            now,
        });
    }, [
        financialMonth.data,
        financialMonth.isError,
        financialMonth.isSuccess,
        now,
        reminders.data,
        reminders.isError,
        reminders.isSuccess,
        role,
        stats.data,
        stats.isError,
        stats.isSuccess,
    ]);
};
