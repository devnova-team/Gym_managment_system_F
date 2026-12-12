import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { isRealCalendarDate } from '@/shared/utils/date';
import { queryKeys } from '@/shared/api/queryKeys';

const DASHBOARD_STATS_KEY = [...queryKeys.dashboard, 'stats'] as const;
const FINANCIAL_SUMMARY_KEY = [...queryKeys.reports, 'financial-summary'] as const;
const REMINDER_DUE_KEY = [...queryKeys.reminders, 'due'] as const;
const REMINDER_LIST_KEY = [...queryKeys.reminders, 'list'] as const;
const SEGMENTED_MEMBERS_KEY = [...queryKeys.communication, 'segmented-members'] as const;
const MESSAGE_TEMPLATES_KEY = [...queryKeys.communication, 'templates'] as const;
const EXPENSE_LIST_KEY = [...queryKeys.expenses, 'list'] as const;
const EXPENSE_SUMMARY_KEY = [...queryKeys.expenses, 'monthly-summary'] as const;
const STORE_PRODUCTS_KEY = [...queryKeys.store, 'products'] as const;
const EQUIPMENT_KEY = [...queryKeys.equipment] as const;

const STATS_EVENT_COALESCE_MS = 3000;
const statsRefetchTimers = new WeakMap<QueryClient, ReturnType<typeof setTimeout>>();

export type AffectedDateRange = {
    from: string;
    to?: string;
};

function normalizedRange(range: AffectedDateRange | undefined) {
    if (!range) return null;
    const to = range.to ?? range.from;
    if (
        !isRealCalendarDate(range.from)
        || !isRealCalendarDate(to)
        || range.from > to
    ) {
        return null;
    }
    return { from: range.from, to };
}

function markDashboardStatsStale(queryClient: QueryClient) {
    const invalidation = queryClient.invalidateQueries({
        queryKey: DASHBOARD_STATS_KEY,
        refetchType: 'none',
    });

    const previousTimer = statsRefetchTimers.get(queryClient);
    if (previousTimer) clearTimeout(previousTimer);

    const timer = setTimeout(() => {
        statsRefetchTimers.delete(queryClient);
        void queryClient.refetchQueries({
            queryKey: DASHBOARD_STATS_KEY,
            type: 'active',
        });
    }, STATS_EVENT_COALESCE_MS);
    statsRefetchTimers.set(queryClient, timer);

    return invalidation;
}

function exactQueryKey(queryKey: QueryKey) {
    return { queryKey, exact: true };
}

function rangesOverlap(
    left: { from: string; to: string },
    right: { from: string; to: string },
) {
    return left.from <= right.to && right.from <= left.to;
}

async function refreshCachedFinancialRanges(
    queryClient: QueryClient,
    affected: AffectedDateRange | undefined,
) {
    const affectedRange = normalizedRange(affected);
    if (!affectedRange) return;

    const matches = queryClient.getQueryCache().findAll({
        queryKey: FINANCIAL_SUMMARY_KEY,
    }).filter((query) => {
        if (query.state.data === undefined) return false;
        const range = query.queryKey[2];
        if (
            typeof range !== 'object'
            || range === null
            || !('from' in range)
            || !('to' in range)
            || typeof range.from !== 'string'
            || typeof range.to !== 'string'
            || !isRealCalendarDate(range.from)
            || !isRealCalendarDate(range.to)
            || range.from > range.to
        ) {
            return false;
        }
        return rangesOverlap({
            from: range.from,
            to: range.to,
        }, affectedRange);
    });

    await Promise.allSettled(matches.map((query) => query.fetch()));
}

export function clearPendingInvalidations(queryClient: QueryClient) {
    const timer = statsRefetchTimers.get(queryClient);
    if (timer) clearTimeout(timer);
    statsRefetchTimers.delete(queryClient);
}

export const attendanceChanged = (
    queryClient: QueryClient,
    options: { segmentMembershipChanged?: boolean } = {},
) => Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.attendance }),
    ...(options.segmentMembershipChanged
        ? [
            queryClient.invalidateQueries({ queryKey: queryKeys.members }),
            queryClient.invalidateQueries({
                queryKey: SEGMENTED_MEMBERS_KEY,
                refetchType: 'none',
            }),
        ]
        : []),
    markDashboardStatsStale(queryClient),
]);

export const memberChanged = (
    queryClient: QueryClient,
    options: { refreshMemberQueries?: boolean } = {},
) => Promise.all([
    ...(options.refreshMemberQueries === false
        ? []
        : [queryClient.invalidateQueries({ queryKey: queryKeys.members })]),
    queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions }),
    queryClient.invalidateQueries({
        queryKey: SEGMENTED_MEMBERS_KEY,
        refetchType: 'none',
    }),
    markDashboardStatsStale(queryClient),
]);

export const subscriptionChanged = async (
    queryClient: QueryClient,
    affected?: AffectedDateRange,
) => {
    await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions }),
        queryClient.invalidateQueries({ queryKey: queryKeys.members }),
        queryClient.invalidateQueries({
            queryKey: SEGMENTED_MEMBERS_KEY,
            refetchType: 'none',
        }),
        markDashboardStatsStale(queryClient),
    ]);
    await refreshCachedFinancialRanges(queryClient, affected);
};

export const planChanged = (queryClient: QueryClient) => Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.plans }),
    queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions }),
    queryClient.invalidateQueries({
        queryKey: SEGMENTED_MEMBERS_KEY,
        refetchType: 'none',
    }),
    markDashboardStatsStale(queryClient),
]);

export const reminderChanged = (queryClient: QueryClient) => Promise.all([
    queryClient.invalidateQueries({
        queryKey: REMINDER_DUE_KEY,
        refetchType: 'none',
    }),
    queryClient.invalidateQueries({
        ...exactQueryKey(REMINDER_LIST_KEY),
        refetchType: 'none',
    }),
]);

export const templateChanged = (queryClient: QueryClient) => Promise.all([
    queryClient.invalidateQueries({
        ...exactQueryKey(MESSAGE_TEMPLATES_KEY),
        refetchType: 'active',
    }),
    queryClient.invalidateQueries({
        queryKey: SEGMENTED_MEMBERS_KEY,
        refetchType: 'active',
    }),
]);

export const expenseChanged = async (
    queryClient: QueryClient,
    affected?: AffectedDateRange,
) => {
    const range = normalizedRange(affected);
    const expenseInvalidations = [
        queryClient.invalidateQueries({ queryKey: EXPENSE_LIST_KEY }),
    ];
    const cachedExpenseSummaries = queryClient.getQueryCache().findAll({
        queryKey: EXPENSE_SUMMARY_KEY,
    }).filter((query) => {
        const month = (query.queryKey[2] as { month?: unknown } | undefined)?.month;
        if (typeof month !== 'string' || !/^\d{4}-\d{2}$/.test(month)) return false;
        const monthRange = { from: `${month}-01`, to: `${month}-31` };
        return !range || rangesOverlap(range, monthRange);
    });
    expenseInvalidations.push(...cachedExpenseSummaries.map((query) =>
        queryClient.invalidateQueries({
            ...exactQueryKey(query.queryKey),
        }),
    ));
    await Promise.all(expenseInvalidations);
    await refreshCachedFinancialRanges(queryClient, affected);
};

export const saleChanged = async (
    queryClient: QueryClient,
    affected?: AffectedDateRange,
) => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.store });
    await refreshCachedFinancialRanges(queryClient, affected);
};

export const storeProductChanged = (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: STORE_PRODUCTS_KEY });

export const equipmentChanged = (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: EQUIPMENT_KEY });
