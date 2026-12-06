import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/features/auth/context/AuthProvider';
import { segmentedMembersQueryOptions } from '@/features/communication/api/communicationQueries';
import { reportKeys } from '@/features/reports/api/reportsQueries';
import { useDashboardDueReminders } from '@/features/dashboard/hooks/useDashboardDueReminders';
import { useDashboardFinancialHistory } from '@/features/dashboard/hooks/useDashboardFinancialHistory';
import {
    isDashboardFinanceForbidden,
    useDashboardFinancialSummary,
} from '@/features/dashboard/hooks/useDashboardFinancial';
import { useDashboardRefresh } from '@/features/dashboard/hooks/useDashboardRefresh';
import { useDashboardPreviousMonth } from '@/features/dashboard/hooks/useDashboardPreviousMonth';
import { useDashboardSegmentIntentPrefetch } from '@/features/dashboard/hooks/useDashboardSegmentIntentPrefetch';
import { useDashboardSegmentPreview } from '@/features/dashboard/hooks/useDashboardSegmentPreview';
import { useDashboardStats } from '@/features/dashboard/hooks/useDashboardStats';
import { DashboardClockProvider } from '@/features/dashboard/hooks/useDashboardClock';
import {
    dashboardDueRemindersQueryOptions,
    dashboardFinancialRangeQueryOptions,
    dashboardFinancialSummaryQueryOptions,
    dashboardStatsQueryOptions,
    prefetchDashboard,
} from '@/features/dashboard/api/dashboardQueries';
import {
    getCalendarMonthOffset,
    getFinancialPeriodRange,
} from '@/features/dashboard/domain/financialPeriods';
import { firstDayOfMonth, lastDayOfMonth, todayInCairo } from '@/shared/utils/date';
import type { DashboardRole } from '@/features/dashboard/types';
import { server } from '@/test/server';
import { makeQueryClient } from '@/shared/api/queryClient';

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
const reminderResponse = {
    success: true,
    message: 'Reminders retrieved successfully.',
    data: { reminders: [] },
};

let statsRequests: string[];
let financialRequests: string[];
let reminderRequests: string[];
let segmentedRequests: number;

const installHandlers = () => {
    server.use(
        http.get('*/api/dashboard/stats', ({ request }) => {
            statsRequests.push(new URL(request.url).search);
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
                data: financialResponse,
            });
        }),
        http.get('*/api/reminders', ({ request }) => {
            reminderRequests.push(new URL(request.url).search);
            return HttpResponse.json(reminderResponse);
        }),
        http.get('*/api/members/segmented', () => {
            segmentedRequests += 1;
            return HttpResponse.json({ data: { segments: { expiring: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }] } } });
        }),
    );
};

const createClient = () => new QueryClient({
    defaultOptions: {
        queries: {
            retry: false,
            staleTime: 5 * 60 * 1000,
            gcTime: Infinity,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
        },
    },
});

const createWrapper = (queryClient: QueryClient, role: DashboardRole, isReady = true) =>
    ({ children }: { children: ReactNode }) => createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
            AuthContext.Provider,
            {
                value: {
                    isAuthenticated: isReady,
                    isReady,
                    user: { id: '1', name: 'Owner', email: null, role, gym_id: '1' },
                    login: () => true,
                    logout: async () => {},
                    isOwner: role === 'owner',
                },
            },
            createElement(DashboardClockProvider, null, children),
        ),
    );

const useDashboardSources = () => ({
    stats: useDashboardStats(),
    financial: useDashboardFinancialSummary(),
    reminders: useDashboardDueReminders(),
});

beforeEach(() => {
    statsRequests = [];
    financialRequests = [];
    reminderRequests = [];
    segmentedRequests = 0;
    installHandlers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('dashboard query options and request budget', () => {
    it('uses a key-only Cairo date for stats and shares the Reports full-month key', () => {
        const now = new Date('2026-04-15T12:00:00Z');
        const day = todayInCairo(now);
        const stats = dashboardStatsQueryOptions(day);
        const month = dashboardFinancialSummaryQueryOptions('month', now);
        const report = reportKeys.financialSummary({
            from: firstDayOfMonth('2026-04'),
            to: lastDayOfMonth('2026-04'),
        });

        expect(stats.queryKey).toEqual(['dashboard', 'stats', { day }]);
        expect(stats.staleTime).toBe(30 * 60 * 1000);
        expect(stats.gcTime).toBe(60 * 60 * 1000);
        expect(stats).not.toHaveProperty('refetchInterval');
        expect(month.queryKey).toEqual(report);
        expect(month.staleTime).toBe(Infinity);
        expect(month.gcTime).toBe(2 * 60 * 60 * 1000);
        expect(dashboardDueRemindersQueryOptions(day).queryKey).toEqual([
            'reminders',
            'due',
            { status: 'due', day },
        ]);
    });

    it('loads exactly three owner sources and sends no stats query string', async () => {
        const queryClient = createClient();
        const { result } = renderHook(useDashboardSources, {
            wrapper: createWrapper(queryClient, 'owner'),
        });

        await waitFor(() => {
            expect(statsRequests).toHaveLength(1);
            expect(financialRequests).toHaveLength(1);
            expect(reminderRequests).toHaveLength(1);
        });
        expect(statsRequests).toEqual(['']);
        expect(reminderRequests[0]).toBe('?status=due');
        expect(financialRequests[0]).toMatch(/^\d{4}-\d{2}-01:\d{4}-\d{2}-\d{2}$/);
        expect(result.current.stats.data?.attendanceSnapshotStatus).toBe('live-unfinalized');
        queryClient.clear();
    });

    it('loads only stats for a receptionist and makes no money or reminder requests before auth is ready', async () => {
        const receptionistClient = createClient();
        renderHook(useDashboardSources, {
            wrapper: createWrapper(receptionistClient, 'receptionist'),
        });

        await waitFor(() => expect(statsRequests).toHaveLength(1));
        expect(financialRequests).toHaveLength(0);
        expect(reminderRequests).toHaveLength(0);
        receptionistClient.clear();

        statsRequests = [];
        const pendingClient = createClient();
        renderHook(useDashboardSources, {
            wrapper: createWrapper(pendingClient, 'owner', false),
        });
        await new Promise((resolve) => setTimeout(resolve, 10));
        expect(statsRequests).toHaveLength(0);
        expect(financialRequests).toHaveLength(0);
        expect(reminderRequests).toHaveLength(0);
        pendingClient.clear();
    });

    it('reuses prefetched entries on mount and makes no requests on a fresh remount', async () => {
        const queryClient = createClient();
        await prefetchDashboard(queryClient, 'owner');
        await waitFor(() => {
            expect(statsRequests).toHaveLength(1);
            expect(financialRequests).toHaveLength(1);
            expect(reminderRequests).toHaveLength(1);
        });

        const first = renderHook(useDashboardSources, {
            wrapper: createWrapper(queryClient, 'owner'),
        });
        await waitFor(() => expect(first.result.current.stats.isSuccess).toBe(true));
        first.unmount();
        renderHook(useDashboardSources, {
            wrapper: createWrapper(queryClient, 'owner'),
        });
        await new Promise((resolve) => setTimeout(resolve, 10));

        expect(statsRequests).toHaveLength(1);
        expect(financialRequests).toHaveLength(1);
        expect(reminderRequests).toHaveLength(1);
        queryClient.clear();
    });

    it('fetches only the selected financial range when the period changes', async () => {
        const queryClient = createClient();
        const { rerender } = renderHook(
            ({ period }: { period: 'month' | 'today' }) => useDashboardFinancialSummary(period),
            {
                initialProps: { period: 'month' as const },
                wrapper: createWrapper(queryClient, 'owner'),
            },
        );
        await waitFor(() => expect(financialRequests).toHaveLength(1));
        rerender({ period: 'today' });
        await waitFor(() => expect(financialRequests).toHaveLength(2));

        expect(statsRequests).toHaveLength(0);
        expect(reminderRequests).toHaveLength(0);
        expect(financialRequests[1]).toMatch(/^\d{4}-\d{2}-\d{2}:\d{4}-\d{2}-\d{2}$/);
        queryClient.clear();
    });

    it('switches to a cached financial period without another request', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-04-15T12:00:00Z'));
        const queryClient = createClient();
        const todayRange = getFinancialPeriodRange('today', new Date());
        await queryClient.prefetchQuery(dashboardFinancialRangeQueryOptions(todayRange));
        expect(financialRequests).toHaveLength(1);

        const hook = renderHook(
            ({ period }: { period: 'month' | 'today' }) => useDashboardFinancialSummary(period),
            {
                initialProps: { period: 'month' as const },
                wrapper: createWrapper(queryClient, 'owner'),
            },
        );
        await vi.waitFor(() => expect(financialRequests).toHaveLength(2));
        hook.rerender({ period: 'today' });
        await vi.waitFor(() => expect(hook.result.current.isSuccess).toBe(true));

        expect(financialRequests).toHaveLength(2);
        hook.unmount();
        queryClient.clear();
        vi.useRealTimers();
    });

    it('manual Refresh refetches only active dashboard sources', async () => {
        const queryClient = createClient();
        const hooks = renderHook(() => ({
            sources: useDashboardSources(),
            refresh: useDashboardRefresh(),
        }), { wrapper: createWrapper(queryClient, 'owner') });
        await waitFor(() => {
            expect(statsRequests).toHaveLength(1);
            expect(financialRequests).toHaveLength(1);
            expect(reminderRequests).toHaveLength(1);
        });
        statsRequests = [];
        financialRequests = [];
        reminderRequests = [];

        await act(async () => hooks.result.current.refresh());
        await waitFor(() => {
            expect(statsRequests).toHaveLength(1);
            expect(financialRequests).toHaveLength(1);
            expect(reminderRequests).toHaveLength(1);
        });
        queryClient.clear();
    });

    it('recomputes the day and month at one Cairo midnight and uses the new keys', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-01-31T21:59:59Z'));
        const queryClient = createClient();
        const hook = renderHook(useDashboardSources, {
            wrapper: createWrapper(queryClient, 'owner'),
        });
        await vi.waitFor(() => {
            expect(statsRequests).toHaveLength(1);
            expect(financialRequests).toEqual(['2026-01-01:2026-01-31']);
            expect(reminderRequests).toHaveLength(1);
        });

        await act(async () => vi.advanceTimersByTimeAsync(1000));
        await vi.waitFor(() => {
            expect(statsRequests).toHaveLength(2);
            expect(financialRequests).toEqual([
                '2026-01-01:2026-01-31',
                '2026-02-01:2026-02-28',
            ]);
            expect(reminderRequests).toHaveLength(2);
        });
        expect(queryClient.getQueryState(dashboardStatsQueryOptions('2026-02-01').queryKey)?.data)
            .toBeDefined();
        hook.unmount();
        queryClient.clear();
    });

    it('keeps the mounted stats query quiet past its safety-net staleTime', async () => {
        const queryClient = createClient();
        const now = new Date('2026-04-15T12:00:00Z');
        vi.useFakeTimers();
        vi.setSystemTime(now);
        const hook = renderHook(() => useDashboardStats(), {
            wrapper: createWrapper(queryClient, 'owner'),
        });
        await vi.waitFor(() => expect(statsRequests).toHaveLength(1));

        await vi.advanceTimersByTimeAsync(31 * 60 * 1000);
        expect(statsRequests).toHaveLength(1);
        hook.unmount();
        const remounted = renderHook(() => useDashboardStats(), {
            wrapper: createWrapper(queryClient, 'owner'),
        });
        await vi.waitFor(() => expect(statsRequests).toHaveLength(2));

        remounted.unmount();
        vi.useRealTimers();
        queryClient.clear();
    });

    it('hides an owner money query after one 403 response without retrying', async () => {
        financialRequests = [];
        server.use(
            http.get('*/api/reports/financial-summary', ({ request }) => {
                financialRequests.push(new URL(request.url).search);
                return new HttpResponse(null, { status: 403 });
            }),
        );
        const queryClient = makeQueryClient();
        const hook = renderHook(() => useDashboardFinancialSummary(), {
            wrapper: createWrapper(queryClient, 'owner'),
        });

        await waitFor(() => expect(isDashboardFinanceForbidden(hook.result.current.error)).toBe(true));
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(financialRequests).toHaveLength(1);
        expect(hook.result.current.data).toBeUndefined();
        hook.unmount();
        queryClient.clear();
    });
});

describe('cache-only readers and intent prefetch', () => {
    it('does not fetch cache-only entries and reacts when another consumer fills them', async () => {
        const queryClient = createClient();
        const wrapper = createWrapper(queryClient, 'owner');
        const { result } = renderHook(() => ({
            previous: useDashboardPreviousMonth(),
            history: useDashboardFinancialHistory(),
            preview: useDashboardSegmentPreview('expiring'),
        }), { wrapper });

        expect(result.current.previous.status).toBe('not-loaded');
        expect(result.current.history.every((entry) => entry.status === 'not-loaded')).toBe(true);
        expect(result.current.preview.status).toBe('not-loaded');
        expect(financialRequests).toHaveLength(0);
        expect(segmentedRequests).toBe(0);

        const previousMonth = getCalendarMonthOffset(new Date(), -1);
        queryClient.setQueryData(reportKeys.financialSummary({
            from: firstDayOfMonth(previousMonth),
            to: lastDayOfMonth(previousMonth),
        }), financialResponse);
        queryClient.setQueryData(segmentedMembersQueryOptions().queryKey, {
            data: {
                segments: {
                    expiring: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }],
                },
            },
        });
        await waitFor(() => {
            expect(result.current.previous.status).toBe('loaded');
            expect(result.current.preview.members).toHaveLength(3);
        });
        expect(result.current.history.some((entry) => entry.status === 'loaded')).toBe(true);
        expect(financialRequests).toHaveLength(0);
        expect(segmentedRequests).toBe(0);
        queryClient.clear();
    });

    it('prefetches segmented members only on intent and deduplicates all intent signals', async () => {
        const queryClient = createClient();
        const { result } = renderHook(() => useDashboardSegmentIntentPrefetch(), {
            wrapper: createWrapper(queryClient, 'owner'),
        });
        expect(segmentedRequests).toBe(0);

        act(() => {
            result.current.onMouseEnter();
            result.current.onFocus();
            result.current.onTouchStart();
        });
        await waitFor(() => expect(segmentedRequests).toBe(1));

        const consumer = renderHook(() => useQuery(segmentedMembersQueryOptions()), {
            wrapper: createWrapper(queryClient, 'owner'),
        });
        await waitFor(() => expect(consumer.result.current.isSuccess).toBe(true));
        expect(segmentedRequests).toBe(1);
        queryClient.clear();
    });
});
