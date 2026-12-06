import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';
import { subscriptionChanged } from '@/shared/api/invalidation';
import { isRealCalendarDate } from '@/shared/utils/date';

const readSubscriptionDate = (value: unknown) => {
    if (typeof value !== 'object' || value === null) return undefined;
    const record = value as Record<string, unknown>;
    const data = typeof record.data === 'object' && record.data !== null
        ? record.data as Record<string, unknown>
        : undefined;
    const subscription = typeof data?.subscription === 'object' && data.subscription !== null
        ? data.subscription as Record<string, unknown>
        : typeof record.subscription === 'object' && record.subscription !== null
            ? record.subscription as Record<string, unknown>
            : undefined;
    const date = data?.start_date ?? subscription?.start_date ?? record.start_date;
    return isRealCalendarDate(date) ? date : undefined;
};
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

// POST /api/subscriptions - Create subscription (payment_method: "cash")
export const useCreateSubscriptionMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (subscriptionData: Record<string, unknown>) => apiRequest('/subscriptions', { method: 'POST', body: subscriptionData }),
        onSuccess: (response, variables) => {
            const transactionDate = readSubscriptionDate(response) ?? readSubscriptionDate(variables);
            return subscriptionChanged(
                queryClient,
                transactionDate ? { from: transactionDate } : undefined,
            );
        },
    });
};

// POST /api/subscriptions/renew - Renew subscription
export const useRenewSubscriptionMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (renewalData: Record<string, unknown>) => apiRequest('/subscriptions/renew', { method: 'POST', body: renewalData }),
        onSuccess: (response, variables) => {
            const transactionDate = readSubscriptionDate(response) ?? readSubscriptionDate(variables);
            return subscriptionChanged(
                queryClient,
                transactionDate ? { from: transactionDate } : undefined,
            );
        },
    });
};
