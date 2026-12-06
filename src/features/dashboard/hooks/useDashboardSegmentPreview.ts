'use client';

import { useQuery } from '@tanstack/react-query';
import { segmentedMembersQueryOptions } from '@/features/communication/api/communicationQueries';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import type { DashboardSegment } from '@/features/dashboard/types';

function getSegmentMembers(response: unknown, segment: DashboardSegment) {
    if (typeof response !== 'object' || response === null) return null;
    const root = response as Record<string, unknown>;
    const data = typeof root.data === 'object' && root.data !== null
        ? root.data as Record<string, unknown>
        : root;
    const groups = typeof data.segments === 'object' && data.segments !== null
        ? data.segments as Record<string, unknown>
        : data;
    const value = groups[segment];
    if (Array.isArray(value)) return value.slice(0, 3);
    if (typeof value === 'object' && value !== null && 'data' in value && Array.isArray(value.data)) {
        return value.data.slice(0, 3);
    }
    return null;
}

export const useDashboardSegmentPreview = (segment: DashboardSegment) => {
    const { role } = usePermissions();
    const query = useQuery({
        ...segmentedMembersQueryOptions(),
        enabled: false,
        select: (response: unknown) => getSegmentMembers(response, segment),
    });

    if (role !== 'owner' && role !== 'receptionist') {
        return { status: 'not-loaded' as const, members: [] };
    }

    return {
        status: query.data === undefined
            ? 'not-loaded' as const
            : query.data === null
                ? 'unavailable' as const
                : 'loaded' as const,
        members: query.data ?? [],
    };
};
