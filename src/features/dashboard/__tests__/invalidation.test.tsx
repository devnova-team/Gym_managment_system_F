import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/features/auth/context/AuthProvider';
import { attendanceChanged, expenseChanged, memberChanged, planChanged, reminderChanged, saleChanged, subscriptionChanged } from '@/shared/api/invalidation';
import { useDashboardStats } from '@/features/dashboard/hooks/useDashboardStats';
import { useDashboardFinancialSummary } from '@/features/dashboard/hooks/useDashboardFinancial';
import { useDashboardDueReminders } from '@/features/dashboard/hooks/useDashboardDueReminders';
import { DashboardClockProvider } from '@/features/dashboard/hooks/useDashboardClock';
import { dashboardStatsQueryOptions } from '@/features/dashboard/api/dashboardQueries';
import { financialSummaryQueryOptions, reportKeys } from '@/features/reports/api/reportsQueries';
import { dueRemindersQueryOptions, remindersKeys } from '@/features/reminders/api/remindersQueries';
import { todayInCairo } from '@/shared/utils/date';
import { useSyncAttendanceMutation } from '@/features/attendance/api/attendanceQueries';
import { server } from '@/test/server';

const statsResponse = {
    active_members: 12,
    today_attendance: 3,
    segmentation: { new: 1, inactive: 2, expiring: 3, expired: 4 },
    attendance_trend: [],
};
const financialResponse = {
    subscription_revenue: '100.00',
    store_revenue: '20.00',
    total_revenue: '120.00',
    total_expenses: '30.00',
    net_profit: '90.00',
};

let statsRequests: number;
let financialRequests: string[];
let financialTotal: string;
let reminderRequests: number;

const createClient = () => new QueryClient({
    defaultOptions: {
        queries: {
            retry: false,
            staleTime: 5 * 60 * 1000,
            gcTime: Infinity,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
        },
        mutations: { retry: false },
    },
});

const createWrapper = (queryClient: QueryClient) => ({ children }: { children: ReactNode }) =>
    createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
            AuthContext.Provider,
            {
                value: {
                    isAuthenticated: true,
                    isReady: true,
                    user: { id: '1', name: 'Owner', email: null, role: 'owner', gym_id: '1' },
                    login: () => true,
                    logout: async () => {},
                    isOwner: true,
                },
            },
            createElement(DashboardClockProvider, null, children),
        ),
    );

const financialOptions = (from: string, to: string) =>
    financialSummaryQueryOptions({ from, to });

const useDashboardSources = () => {
    useDashboardStats();
    useDashboardFinancialSummary();
    useDashboardDueReminders();
};

beforeEach(() => {
    statsRequests = 0;
    financialRequests = [];
    financialTotal = '120.00';
    reminderRequests = 0;
    server.use(
        http.get('*/api/dashboard/stats', () => {
            statsRequests += 1;
            return HttpResponse.json({
                success: true,
                message: 'Dashboard stats retrieved successfully.',
                data: statsResponse,
            });
        }),
        http.get('*/api/reports/financial-summary', ({ request }) => {
            const url = new URL(request.url);
            financialRequests.push(`${url.searchParams.get('from')}:${url.searchParams.get('to')}`);
            return HttpResponse.json({
                success: true,
                message: 'Financial summary retrieved successfully.',
                data: { ...financialResponse, total_revenue: financialTotal },
            });
        }),
        http.get('*/api/reminders', () => {
            reminderRequests += 1;
            return HttpResponse.json({
                success: true,
                message: 'Reminders retrieved successfully.',
                data: { reminders: [] },
            });
        }),
        http.post('*/api/attendance/sync', () => HttpResponse.json({ success: true })),
    );
});

afterEach(() => {
    vi.useRealTimers();
});

describe('dashboard invalidation registry', () => {
    it('makes no requests while the dashboard is unmounted and idle', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-04-15T12:00:00Z'));
        const queryClient = createClient();
        const hook = renderHook(useDashboardSources, {
            wrapper: createWrapper(queryClient),
        });
        await vi.waitFor(() => {
            expect(statsRequests).toBe(1);
            expect(financialRequests).toHaveLength(1);
            expect(reminderRequests).toBe(1);
        });
        hook.unmount();
        statsRequests = 0;
        financialRequests = [];
        reminderRequests = 0;

        await vi.advanceTimersByTimeAsync(31 * 60 * 1000);

        expect(statsRequests).toBe(0);
        expect(financialRequests).toHaveLength(0);
        expect(reminderRequests).toBe(0);
        queryClient.clear();
    });

    it('coalesces five attendance events within three seconds to one trailing Stats request', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-04-15T12:00:00Z'));
        const queryClient = createClient();
        const hook = renderHook(() => useDashboardStats(), {
            wrapper: createWrapper(queryClient),
        });
        await vi.waitFor(() => expect(statsRequests).toBe(1));
        statsRequests = 0;

        for (let index = 0; index < 5; index += 1) {
            await act(async () => attendanceChanged(queryClient));
            if (index < 4) {
                await act(async () => vi.advanceTimersByTimeAsync(500));
            }
        }

        await act(async () => vi.advanceTimersByTimeAsync(2999));
        expect(statsRequests).toBe(0);
        await act(async () => vi.advanceTimersByTimeAsync(1));
        await vi.waitFor(() => expect(statsRequests).toBe(1));

        hook.unmount();
        queryClient.clear();
    });

    it('coalesces 500 attendance events to one trailing active Stats request', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-04-15T12:00:00Z'));
        const queryClient = createClient();
        const hook = renderHook(() => useDashboardStats(), {
            wrapper: createWrapper(queryClient),
        });
        await vi.waitFor(() => expect(statsRequests).toBe(1));
        statsRequests = 0;

        await act(async () => {
            await Promise.all(Array.from({ length: 500 }, () => attendanceChanged(queryClient)));
        });
        expect(queryClient.getQueryState(dashboardStatsQueryOptions(todayInCairo()).queryKey)?.isInvalidated)
            .toBe(true);
        await vi.advanceTimersByTimeAsync(2999);
        expect(statsRequests).toBe(0);
        await vi.advanceTimersByTimeAsync(1);
        await vi.waitFor(() => expect(statsRequests).toBe(1));

        hook.unmount();
        queryClient.clear();
    });

    it('treats an offline-sync mutation as one event and one coalesced Stats refresh', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-04-15T12:00:00Z'));
        const queryClient = createClient();
        const statsHook = renderHook(() => useDashboardStats(), {
            wrapper: createWrapper(queryClient),
        });
        const mutationHook = renderHook(() => useSyncAttendanceMutation(), {
            wrapper: createWrapper(queryClient),
        });
        await vi.waitFor(() => expect(statsRequests).toBe(1));
        statsRequests = 0;

        await act(async () => {
            await mutationHook.result.current.mutateAsync({ records: Array.from({ length: 50 }, (_, index) => ({ local_id: String(index) })) });
        });
        expect(statsRequests).toBe(0);
        await vi.advanceTimersByTimeAsync(3000);
        await vi.waitFor(() => expect(statsRequests).toBe(1));

        statsHook.unmount();
        mutationHook.unmount();
        queryClient.clear();
    });

    it('marks member, subscription, and plan snapshots stale without immediate Stats fetches', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-04-15T12:00:00Z'));
        const queryClient = createClient();
        const hook = renderHook(() => useDashboardStats(), {
            wrapper: createWrapper(queryClient),
        });
        await vi.waitFor(() => expect(statsRequests).toBe(1));
        statsRequests = 0;

        await act(async () => {
            await Promise.all([
                memberChanged(queryClient),
                subscriptionChanged(queryClient),
                planChanged(queryClient),
            ]);
        });
        expect(queryClient.getQueryState(dashboardStatsQueryOptions(todayInCairo()).queryKey)?.isInvalidated)
            .toBe(true);
        expect(statsRequests).toBe(0);
        await vi.advanceTimersByTimeAsync(3000);
        await vi.waitFor(() => expect(statsRequests).toBe(1));

        hook.unmount();
        queryClient.clear();
    });

    it('marks due reminders invalid without an immediate request', async () => {
        const queryClient = createClient();
        const day = todayInCairo();
        await queryClient.fetchQuery(dueRemindersQueryOptions(day));
        reminderRequests = 0;

        await reminderChanged(queryClient);

        expect(reminderRequests).toBe(0);
        expect(queryClient.getQueryState(remindersKeys.due(day))?.isInvalidated).toBe(true);
        queryClient.clear();
    });

    it('refreshes only cached overlapping financial ranges, both active and inactive', async () => {
        const queryClient = createClient();
        const activeRange = { from: '2026-02-01', to: '2026-02-28' };
        const inactiveRange = { from: '2026-02-12', to: '2026-02-18' };
        const untouchedRange = { from: '2026-03-01', to: '2026-03-31' };
        const uncachedOverlappingRange = { from: '2026-02-20', to: '2026-02-21' };
        await Promise.all([
            queryClient.prefetchQuery(financialOptions(activeRange.from, activeRange.to)),
            queryClient.prefetchQuery(financialOptions(inactiveRange.from, inactiveRange.to)),
            queryClient.prefetchQuery(financialOptions(untouchedRange.from, untouchedRange.to)),
        ]);
        financialRequests = [];

        const uncached = renderHook(
            () => useQuery({
                ...financialOptions(uncachedOverlappingRange.from, uncachedOverlappingRange.to),
                enabled: false,
            }),
            { wrapper: createWrapper(queryClient) },
        );
        const active = renderHook(
            () => useQuery(financialOptions(activeRange.from, activeRange.to)),
            { wrapper: createWrapper(queryClient) },
        );
        await waitFor(() => expect(active.result.current.isSuccess).toBe(true));
        financialTotal = '321.00';

        await expenseChanged(queryClient, { from: '2026-02-15' });

        expect(financialRequests.sort()).toEqual([
            '2026-02-01:2026-02-28',
            '2026-02-12:2026-02-18',
        ]);
        expect(queryClient.getQueryCache().findAll({
            queryKey: reportKeys.financialSummaryRoot,
        })).toHaveLength(4);
        expect(queryClient.getQueryData(reportKeys.financialSummary(activeRange))).toMatchObject({
            total_revenue: '321.00',
        });
        expect(queryClient.getQueryData(reportKeys.financialSummary(inactiveRange))).toMatchObject({
            total_revenue: '321.00',
        });
        expect(queryClient.getQueryData(reportKeys.financialSummary(untouchedRange))).toMatchObject({
            total_revenue: '120.00',
        });
        expect(uncached.result.current.data).toBeUndefined();

        active.unmount();
        uncached.unmount();
        queryClient.clear();
    });

    it('does not refresh Dashboard Stats for store sales, expenses, or undated subscription mutations', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-04-15T12:00:00Z'));
        const queryClient = createClient();
        const statsHook = renderHook(() => useDashboardStats(), {
            wrapper: createWrapper(queryClient),
        });
        await vi.waitFor(() => expect(statsRequests).toBe(1));
        statsRequests = 0;

        await saleChanged(queryClient);
        await expenseChanged(queryClient, { from: '2026-02-15' });
        await vi.advanceTimersByTimeAsync(3000);

        expect(statsRequests).toBe(0);
        await subscriptionChanged(queryClient);
        await vi.advanceTimersByTimeAsync(3000);
        await vi.waitFor(() => expect(statsRequests).toBe(1));
        statsHook.unmount();
        queryClient.clear();
    });
});
