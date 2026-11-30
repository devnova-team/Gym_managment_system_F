import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';
import { toList } from '@/shared/utils/apiResponse';

export const subscriptionKeys = {
    all: queryKeys.subscriptions,
    list: () => [...subscriptionKeys.all, 'list'] as const,
    detail: (id) => [...subscriptionKeys.all, 'detail', String(id)] as const,
};

// Member lookup for subscription forms uses the shared members query namespace.
export const memberLookupKeys = {
    search: (search) => ['members', 'lookup', search ?? ''] as const,
};

// ---------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------

// GET /api/subscriptions - List subscriptions with their member and plan
export const useSubscriptionsQuery = (options: Record<string, unknown> = {}) => useQuery({
    queryKey: subscriptionKeys.list(),
    queryFn: ({ signal }) => apiRequest('/subscriptions', { signal }),
    select: (response) => toList(response?.data?.subscriptions),
    ...options,
});

// GET /api/subscriptions/{id} - Get subscription details
export const useSubscriptionQuery = (id) => useQuery({
    queryKey: subscriptionKeys.detail(id),
    queryFn: ({ signal }) => apiRequest(`/subscriptions/${encodeURIComponent(id)}`, { signal }),
    select: (response) => response?.data?.subscription ?? null,
    enabled: Boolean(id),
});

// GET /api/members?search= - Member options for the subscription form (searched on the server)
export const useMemberLookupQuery = (search, { enabled = true } = {}) => useQuery({
    queryKey: memberLookupKeys.search(search),
    queryFn: ({ signal }) => apiRequest('/members', { params: { search }, signal }),
    select: (response) => toList(response?.data?.members),
    placeholderData: keepPreviousData, // keep the last results visible while typing
    enabled,
});

// ---------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------

// Refresh subscriptions and related member, dashboard, and report data.
const useInvalidateSubscriptions = () => {
    const queryClient = useQueryClient();

    return (subscriptionId?) => {
        const invalidations = [
            queryClient.invalidateQueries({ queryKey: subscriptionKeys.all }),
            queryClient.invalidateQueries({ queryKey: queryKeys.members }),
            queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
            queryClient.invalidateQueries({ queryKey: queryKeys.reports }),
        ];
        if (subscriptionId) {
            invalidations.push(
                queryClient.invalidateQueries({
                    queryKey: subscriptionKeys.detail(subscriptionId),
                }),
            );
        }
        return Promise.all(invalidations);
    };
};

// POST /api/subscriptions - Create subscription (payment_method: "cash")
export const useCreateSubscriptionMutation = () => {
    const invalidate = useInvalidateSubscriptions();

    return useMutation({
        mutationFn: (subscriptionData: Record<string, unknown>) => apiRequest('/subscriptions', { method: 'POST', body: subscriptionData }),
        onSuccess: () => invalidate(),
    });
};

// POST /api/subscriptions/renew - Renew subscription
export const useRenewSubscriptionMutation = () => {
    const invalidate = useInvalidateSubscriptions();

    return useMutation({
        mutationFn: (renewalData: Record<string, unknown>) => apiRequest('/subscriptions/renew', { method: 'POST', body: renewalData }),
        onSuccess: (_response, { subscription_id }) => invalidate(subscription_id),
    });
};
