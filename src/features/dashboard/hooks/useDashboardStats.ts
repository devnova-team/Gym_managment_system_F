'use client';

import { useQuery } from '@tanstack/react-query';
import useAuth from '@/features/auth/hooks/useAuth';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { dashboardStatsQueryOptions } from '@/features/dashboard/api/dashboardQueries';
import { buildAttendanceWindow } from '@/features/dashboard/domain/attendance';
import { useDashboardNow } from '@/features/dashboard/hooks/useDashboardClock';
import { todayInCairo } from '@/shared/utils/date';
import type { DashboardStatsResponse } from '@/features/dashboard/types';

export type DashboardStatsViewModel = DashboardStatsResponse & {
    attendanceWindow: ReturnType<typeof buildAttendanceWindow>;
    attendanceSnapshotStatus: 'live-unfinalized';
};

export const useDashboardStats = () => {
    const { isReady } = useAuth();
    const { role } = usePermissions();
    const now = useDashboardNow();
    const day = todayInCairo(now);
    const enabled = isReady && (role === 'owner' || role === 'receptionist');

    return useQuery({
        ...dashboardStatsQueryOptions(day),
        enabled,
        select: (stats): DashboardStatsViewModel => ({
            ...stats,
            attendanceWindow: buildAttendanceWindow(stats.attendance_trend, now),
            attendanceSnapshotStatus: 'live-unfinalized',
        }),
    });
};
