import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';
import type { Plan, PlanInput } from '@/features/plans/types';

type PlansResponse = {
    data?: {
        plans?: Plan[] | { data?: Plan[] };
    };
};

export const planKeys = {
    all: queryKeys.plans,
    list: () => [...planKeys.all, 'list'] as const,
};

// GET /api/plans - List the gym's plans
export const usePlansQuery = ({ enabled = true } = {}) => useQuery({
    queryKey: planKeys.list(),
    queryFn: ({ signal }) => apiRequest('/plans', { signal }),
    select: (response: PlansResponse): Plan[] => {
        const plans = response?.data?.plans;
        return Array.isArray(plans) ? plans : plans?.data ?? [];
    },
    staleTime: 5 * 60 * 1000, // plans rarely change
    enabled,
});

// Plans are embedded in subscriptions, so changing a plan refreshes both caches.
const useInvalidatePlans = () => {
    const queryClient = useQueryClient();

    return () => {
        return Promise.all([
            queryClient.invalidateQueries({ queryKey: planKeys.all }),
            queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions }),
            queryClient.invalidateQueries({ queryKey: queryKeys.members }),
            queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
        ]);
    };
};

// POST /api/plans - Create plan (Owner only)
export const useCreatePlanMutation = () => {
    const invalidate = useInvalidatePlans();

    return useMutation({
        mutationFn: (planData: PlanInput) => apiRequest('/plans', { method: 'POST', body: planData }),
        onSuccess: invalidate,
    });
};

// PUT /api/plans/{id} - Update plan (Owner only)
export const useUpdatePlanMutation = () => {
    const invalidate = useInvalidatePlans();

    return useMutation({
        mutationFn: ({ id, ...planData }: { id: number | string } & Partial<PlanInput>) => (
            apiRequest(`/plans/${encodeURIComponent(id)}`, { method: 'PUT', body: planData })
        ),
        onSuccess: invalidate,
    });
};

// DELETE /api/plans/{id} - Delete plan (Owner only; fails while it has active subscriptions)
export const useDeletePlanMutation = () => {
    const invalidate = useInvalidatePlans();

    return useMutation({
        mutationFn: (id: number | string) => apiRequest(`/plans/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        onSuccess: invalidate,
    });
};
