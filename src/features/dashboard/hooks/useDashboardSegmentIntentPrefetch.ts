'use client';

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import useAuth from '@/features/auth/hooks/useAuth';
import { segmentedMembersQueryOptions } from '@/features/communication/api/communicationQueries';

export const useDashboardSegmentIntentPrefetch = () => {
    const queryClient = useQueryClient();
    const { isReady, user } = useAuth();
    const prefetch = useCallback(() => {
        if (!isReady || (user?.role !== 'owner' && user?.role !== 'receptionist')) return;
        return queryClient.prefetchQuery(segmentedMembersQueryOptions());
    }, [isReady, queryClient, user?.role]);

    return {
        onMouseEnter: prefetch,
        onFocus: prefetch,
        onTouchStart: prefetch,
    };
};
