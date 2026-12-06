import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Profiler, createElement, type JSX, type ProfilerOnRenderCallback, type ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/features/auth/context/AuthProvider';
import { segmentedMembersQueryOptions } from '@/features/communication/api/communicationQueries';
import {
    dashboardFinancialRangeQueryOptions,
    dashboardStatsQueryOptions,
} from '@/features/dashboard/api/dashboardQueries';
import { getCalendarMonthOffset } from '@/features/dashboard/domain/financialPeriods';
import { firstDayOfMonth, lastDayOfMonth, todayInCairo } from '@/shared/utils/date';
import DashboardOverview from '@/features/dashboard/screens/overview';
import { buildMiniBarGeometry } from '@/shared/components/ui/dashboard/MiniBars';
import { WidgetErrorBoundary } from '@/shared/components/ui/dashboard/WidgetErrorBoundary';
import { WidgetState } from '@/shared/components/ui/dashboard/WidgetState';
import { DashboardClockProvider } from '@/features/dashboard/hooks/useDashboardClock';
import { ActionCenter } from '@/features/dashboard/screens/overview/widgets/ActionCenter';
import { KpiRow } from '@/features/dashboard/screens/overview/widgets/KpiRow';
import { AttendanceMini } from '@/features/dashboard/screens/overview/widgets/AttendanceMini';
import { MonthlyFinancialSummary } from '@/features/dashboard/screens/overview/widgets/MonthlyFinancialSummary';
import { PriorityList } from '@/features/dashboard/screens/overview/widgets/PriorityList';
import { LazyWidgetSlot } from '@/features/dashboard/screens/overview/LazyWidgetSlot';
import DashboardOverviewError from '@/app/dashboard/overview/error';
import i18n from '@/shared/i18n';
import { server } from '@/test/server';

const financial = {
    subscription_revenue: '100.00',
    store_revenue: '20.00',
    total_revenue: '120.00',
    total_expenses: '30.00',
    net_profit: '90.00',
};

const makeStats = (overrides: Record<string, unknown> = {}) => ({
    active_members: 12,
    today_attendance: 3,
    segmentation: { new: 1, inactive: 2, expiring: 3, expired: 4 },
    attendance_trend: [],
    ...overrides,
});

const statsEnvelope = (data: ReturnType<typeof makeStats>) => ({
    success: true,
    message: 'Dashboard stats retrieved successfully.',
    data,
});

const financialEnvelope = {
    success: true,
    message: 'Financial summary retrieved successfully.',
    data: financial,
};

const client = () => new QueryClient({
    defaultOptions: {
        queries: {
            retry: false,
            retryDelay: 0,
            gcTime: Infinity,
            refetchOnWindowFocus: false,
        },
    },
});

function wrapper(queryClient: QueryClient, role: 'owner' | 'receptionist') {
    return ({ children }: { children: ReactNode }) => createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
            AuthContext.Provider,
            {
                value: {
                    isAuthenticated: true,
                    isReady: true,
                    user: {
                        id: '1',
                        name: 'Test User',
                        email: null,
                        role,
                        gym_id: '1',
                    },
                    login: () => true,
                    logout: async () => {},
                    isOwner: role === 'owner',
                },
            },
            createElement(DashboardClockProvider, null, children),
        ),
    );
}

function installHandlers({
    stats = makeStats(),
    financeStatus = 200,
    statsStatus = 200,
    requestCounts,
}: {
    stats?: ReturnType<typeof makeStats>;
    financeStatus?: number;
    statsStatus?: number;
    requestCounts?: { stats: number; finance: number; reminders: number; segmented: number };
} = {}) {
    server.use(
        http.get('*/api/dashboard/stats', () => {
            if (requestCounts) requestCounts.stats += 1;
            return statsStatus === 200
                ? HttpResponse.json(statsEnvelope(stats))
                : new HttpResponse(null, { status: statsStatus });
        }),
        http.get('*/api/reports/financial-summary', () => {
            if (requestCounts) requestCounts.finance += 1;
            return financeStatus === 200
                ? HttpResponse.json(financialEnvelope)
                : new HttpResponse(null, { status: financeStatus });
        }),
        http.get('*/api/reminders', () => {
            if (requestCounts) requestCounts.reminders += 1;
            return HttpResponse.json({
                success: true,
                message: 'Reminders retrieved successfully.',
                data: { reminders: [] },
            });
        }),
        http.get('*/api/members/segmented', () => {
            if (requestCounts) requestCounts.segmented += 1;
            return HttpResponse.json({ data: { segments: {} } });
        }),
    );
}

beforeEach(async () => {
    await i18n.changeLanguage('en');
});

afterEach(() => {
    vi.useRealTimers();
});

describe('overview widgets', () => {
    it('shows all owner widgets and omits money, reminder, and trend widgets for a receptionist', async () => {
        const requestCounts = { stats: 0, finance: 0, reminders: 0, segmented: 0 };
        installHandlers({ requestCounts });
        const ownerClient = client();
        const month = getCalendarMonthOffset(new Date(), 0);
        const previousMonth = getCalendarMonthOffset(new Date(), -1);
        for (const cachedMonth of [month, previousMonth]) {
            ownerClient.setQueryData(
                dashboardFinancialRangeQueryOptions({
                    from: firstDayOfMonth(cachedMonth),
                    to: lastDayOfMonth(cachedMonth),
                }).queryKey,
                financial,
            );
        }
        const owner = render(<DashboardOverview />, { wrapper: wrapper(ownerClient, 'owner') });
        expect(await screen.findByText('Welcome, Test User')).toBeInTheDocument();
        expect(await screen.findByText('Member follow-up')).toBeInTheDocument();
        expect(owner.queryByRole('link', { name: 'Register Member' })).not.toBeInTheDocument();
        expect(owner.queryByRole('link', { name: 'Quick Check-in' })).not.toBeInTheDocument();
        expect(await screen.findByText('Attendance · 7 days')).toBeInTheDocument();
        expect(await screen.findByText('Monthly financial summary')).toBeInTheDocument();
        expect(screen.getByText('Attendance · 7 days').closest('.dashboard-widget'))
            .toHaveClass('min-h-[360px]');
        expect(screen.getByText('Monthly financial summary').closest('.dashboard-widget'))
            .toHaveClass('min-h-[440px]');
        expect(owner.container).toHaveTextContent('Revenue');
        expect(requestCounts.segmented).toBe(0);
        owner.unmount();
        ownerClient.clear();

        const receptionistClient = client();
        const receptionistCounts = { stats: 0, finance: 0, reminders: 0, segmented: 0 };
        installHandlers({ requestCounts: receptionistCounts });
        const { container } = render(<DashboardOverview />, {
            wrapper: wrapper(receptionistClient, 'receptionist'),
        });
        await screen.findByText('Key metrics');
        await screen.findByText('Member follow-up');
        expect(container).not.toHaveTextContent('Revenue');
        expect(container).not.toHaveTextContent('Monthly financial summary');
        expect(container).not.toHaveTextContent('Attendance · 7 days');
        expect(container).not.toHaveTextContent('Open reminders');
        await waitFor(() => expect(receptionistCounts.stats).toBe(1));
        expect(receptionistCounts.finance).toBe(0);
        expect(receptionistCounts.reminders).toBe(0);
        receptionistClient.clear();
    });

    it('keeps financial KPIs available when the stats endpoint fails', async () => {
        installHandlers({ statsStatus: 500 });
        const queryClient = client();
        render(<KpiRow />, { wrapper: wrapper(queryClient, 'owner') });

        expect(await screen.findByText('120.00 EGP')).toBeInTheDocument();
        expect(await screen.findByRole('alert')).toHaveTextContent('This dashboard data could not be loaded.');
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        queryClient.clear();
    });

    it('retries one finance 500, shows Retry, and recovers after manual retry', async () => {
        installHandlers();
        let financeAttempts = 0;
        server.use(
            http.get('*/api/reports/financial-summary', () => {
                financeAttempts += 1;
                return financeAttempts <= 2
                    ? new HttpResponse(null, { status: 500 })
                    : HttpResponse.json(financialEnvelope);
            }),
        );
        const queryClient = client();
        render(<KpiRow />, { wrapper: wrapper(queryClient, 'owner') });

        expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
        await waitFor(() => expect(financeAttempts).toBe(2));
        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
        expect(await screen.findByText('120.00 EGP')).toBeInTheDocument();
        expect(financeAttempts).toBe(3);
        queryClient.clear();
    });

    it('hides money when the financial endpoint returns 403', async () => {
        const requestCounts = { stats: 0, finance: 0, reminders: 0, segmented: 0 };
        installHandlers({ financeStatus: 403, requestCounts });
        const queryClient = client();
        const { container } = render(<KpiRow />, { wrapper: wrapper(queryClient, 'owner') });

        await screen.findByText('12');
        await waitFor(() => expect(requestCounts.finance).toBe(1));
        await waitFor(() => expect(container).not.toHaveTextContent('Revenue'));
        expect(container).not.toHaveTextContent('120.00 EGP');
        queryClient.clear();
    });

    it('keeps individual stats widgets usable with query error and Retry states', async () => {
        installHandlers({ statsStatus: 500 });
        const priorityClient = client();
        const priority = render(
            <PriorityList />,
            { wrapper: wrapper(priorityClient, 'owner') },
        );
        expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
        priority.unmount();
        priorityClient.clear();

        const actionClient = client();
        const action = render(
            <ActionCenter />,
            { wrapper: wrapper(actionClient, 'receptionist') },
        );
        expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        action.unmount();
        actionClient.clear();

        const attendanceClient = client();
        render(
            <AttendanceMini />,
            { wrapper: wrapper(attendanceClient, 'owner') },
        );
        expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        attendanceClient.clear();
    });

    it('shows an explicit error when the Stats contract omits segmentation', async () => {
        installHandlers({ stats: makeStats({ segmentation: undefined }) });
        const queryClient = client();
        render(<ActionCenter />, { wrapper: wrapper(queryClient, 'receptionist') });

        expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        queryClient.clear();
    });

    it('fails if Stats fields are read above data in the real response envelope', async () => {
        const today = todayInCairo(new Date());
        const todayDate = new Date(`${today}T12:00:00Z`);
        const attendanceTrend = Array.from({ length: 7 }, (_, index) => {
            const date = new Date(todayDate);
            date.setUTCDate(date.getUTCDate() - (6 - index));
            return { date: date.toISOString().slice(0, 10), total: index + 1 };
        });
        installHandlers({
            stats: makeStats({
                active_members: 25,
                today_attendance: 12,
                segmentation: { new: 5, inactive: 3, expiring: 4, expired: 2 },
                attendance_trend: attendanceTrend,
            }),
        });
        const queryClient = client();
        const { container } = render(
            <>
                <KpiRow />
                <ActionCenter />
                <AttendanceMini />
            </>,
            { wrapper: wrapper(queryClient, 'receptionist') },
        );

        expect(await screen.findByText('25')).toBeInTheDocument();
        expect(screen.getByText('12')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /New members.*5/ })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Inactive members.*3/ })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Expiring soon.*4/ })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Expired subscriptions.*2/ })).toBeInTheDocument();
        const chart = await screen.findByRole('img', { name: /Seven-day attendance totals/ });
        const bars = chart.querySelectorAll('rect');
        expect(bars).toHaveLength(7);
        const summary = screen.getByText(/Seven-day totals:/, { selector: 'p' });
        expect(summary).toHaveTextContent('11/28: 1');
        expect(summary).toHaveTextContent('12/4: 7');
        expect(bars[6]).toHaveAttribute(
            'fill',
            'var(--dashboard-chart-today)',
        );
        expect(container).not.toHaveTextContent('NaN');
        queryClient.clear();
    });

    it('renders all-clear and brand-new priority states from the domain result', async () => {
        installHandlers({
            stats: makeStats({
                segmentation: { new: 0, inactive: 0, expiring: 0, expired: 0 },
                attendance_trend: [{ date: '2026-12-01', total: 0 }],
            }),
        });
        const queryClient = client();
        const allClear = render(<PriorityList />, { wrapper: wrapper(queryClient, 'owner') });
        expect(await screen.findByText('No priority actions right now.')).toBeInTheDocument();
        allClear.unmount();
        queryClient.clear();

        installHandlers({
            stats: makeStats({
                active_members: 0,
                today_attendance: 0,
                segmentation: { new: 0, inactive: 0, expiring: 0, expired: 0 },
                attendance_trend: [],
            }),
        });
        const newClient = client();
        render(<PriorityList />, { wrapper: wrapper(newClient, 'owner') });
        expect(await screen.findByText('Your gym is ready to get started.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Create a plan' })).toHaveAttribute('href', '/dashboard/plans');
        expect(screen.getByRole('link', { name: 'Add a member' })).toHaveAttribute('href', '/dashboard/members');
        newClient.clear();
    });

    it('paints stats-backed priorities before finance and reminder checks settle', async () => {
        installHandlers({
            stats: makeStats({
                segmentation: { new: 0, inactive: 0, expiring: 1, expired: 0 },
            }),
        });
        let financeSettled = false;
        let remindersSettled = false;
        const delayResponse = () => new Promise((resolve) => setTimeout(resolve, 500));
        server.use(
            http.get('*/api/reports/financial-summary', async () => {
                await delayResponse();
                financeSettled = true;
                return HttpResponse.json(financialEnvelope);
            }),
            http.get('*/api/reminders', async () => {
                await delayResponse();
                remindersSettled = true;
                return HttpResponse.json({
                    success: true,
                    message: 'Reminders retrieved successfully.',
                    data: { reminders: [] },
                });
            }),
        );
        const queryClient = client();
        const view = render(<PriorityList />, { wrapper: wrapper(queryClient, 'owner') });

        expect(await screen.findByText('1 subscriptions expire soon.')).toBeInTheDocument();
        expect(financeSettled).toBe(false);
        expect(remindersSettled).toBe(false);
        view.unmount();
        queryClient.clear();
    });

    it('provides a segment deep link and only renders allow-listed cached WhatsApp URLs', async () => {
        installHandlers({
            stats: makeStats({
                segmentation: { new: 0, inactive: 0, expiring: 1, expired: 0 },
            }),
        });
        const queryClient = client();
        queryClient.setQueryData(segmentedMembersQueryOptions().queryKey, {
            data: {
                segments: {
                    expiring: [
                        { id: 1, name: 'Allowed Member', whatsapp_url: 'https://wa.me/20123456789' },
                        { id: 2, name: 'Rejected Member', whatsapp_url: 'https://example.com/message' },
                    ],
                },
            },
        });
        render(<PriorityList />, { wrapper: wrapper(queryClient, 'owner') });

        expect(await screen.findByRole('link', { name: 'Review members' }))
            .toHaveAttribute('href', '/dashboard/communication?segment=expiring');
        fireEvent.click(screen.getByRole('button', { name: 'Show cached members' }));
        expect(await screen.findByText('Allowed Member')).toBeInTheDocument();
        expect(screen.getByText('Rejected Member')).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: 'WhatsApp' })).toHaveLength(1);
        expect(queryClient.getQueryState(segmentedMembersQueryOptions().queryKey)?.fetchStatus).toBe('idle');
        queryClient.clear();
    });

    it('keeps financial KPIs on the month range without a period switcher', async () => {
        const requestCounts = { stats: 0, finance: 0, reminders: 0, segmented: 0 };
        installHandlers({ requestCounts });
        const queryClient = client();
        const { container } = render(<KpiRow />, { wrapper: wrapper(queryClient, 'owner') });
        await screen.findByText('120.00 EGP');
        expect(requestCounts.stats).toBe(1);
        expect(requestCounts.finance).toBe(1);

        expect(screen.queryByRole('button', { name: 'This week' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Today' })).not.toBeInTheDocument();
        expect(container).toHaveTextContent('This month');
        expect(requestCounts.reminders).toBe(0);
        queryClient.clear();
    });

    it('shows a cache-only month list only with two cached months and labels gaps', async () => {
        const queryClient = client();
        const months = [
            getCalendarMonthOffset(new Date(), -5),
            getCalendarMonthOffset(new Date(), -4),
            getCalendarMonthOffset(new Date(), -3),
            getCalendarMonthOffset(new Date(), -2),
            getCalendarMonthOffset(new Date(), -1),
            getCalendarMonthOffset(new Date(), 0),
        ];
        const seedMonth = (month: string) => {
            queryClient.setQueryData(
                dashboardFinancialRangeQueryOptions({
                    from: firstDayOfMonth(month),
                    to: lastDayOfMonth(month),
                }).queryKey,
                financial,
            );
        };
        seedMonth(months[0]);
        const hidden = render(
            <MonthlyFinancialSummary />,
            { wrapper: wrapper(queryClient, 'owner') },
        );
        await waitFor(() => expect(hidden.container).toBeEmptyDOMElement());
        hidden.unmount();
        seedMonth(months[1]);
        const counts = { stats: 0, finance: 0, reminders: 0, segmented: 0 };
        installHandlers({ requestCounts: counts });
        const shown = render(
            <MonthlyFinancialSummary />,
            { wrapper: wrapper(queryClient, 'owner') },
        );
        expect(await screen.findAllByText('Not loaded in cache')).toHaveLength(4);
        expect(shown.container).toHaveTextContent('120.00 EGP');
        expect(counts.finance).toBe(0);
        expect(counts.reminders).toBe(0);
        queryClient.clear();
    });

    it('hides cached monthly money history when a financial 403 is in cache', async () => {
        const queryClient = client();
        const currentMonth = getCalendarMonthOffset(new Date(), 0);
        for (const month of [
            getCalendarMonthOffset(new Date(), -2),
            getCalendarMonthOffset(new Date(), -1),
        ]) {
            queryClient.setQueryData(
                dashboardFinancialRangeQueryOptions({
                    from: firstDayOfMonth(month),
                    to: lastDayOfMonth(month),
                }).queryKey,
                financial,
            );
        }
        const requestCounts = { stats: 0, finance: 0, reminders: 0, segmented: 0 };
        installHandlers({ financeStatus: 403, requestCounts });
        await queryClient.prefetchQuery(dashboardFinancialRangeQueryOptions({
            from: firstDayOfMonth(currentMonth),
            to: lastDayOfMonth(currentMonth),
        }));

        const view = render(
            <MonthlyFinancialSummary />,
            { wrapper: wrapper(queryClient, 'owner') },
        );
        await waitFor(() => expect(view.container).toBeEmptyDOMElement());
        expect(requestCounts.finance).toBe(1);
        queryClient.clear();
    });

    it('uses localized Arabic numerals in the KPI row', async () => {
        await i18n.changeLanguage('ar');
        installHandlers({ stats: makeStats({ active_members: 12 }) });
        const queryClient = client();
        const { container } = render(<KpiRow />, { wrapper: wrapper(queryClient, 'owner') });
        await screen.findByText('١٢');
        expect(container).toHaveTextContent('الإيرادات');
        queryClient.clear();
    });

    it('isolates widget renders across financial and stats refreshes', async () => {
        const requestCounts = { stats: 0, finance: 0, reminders: 0, segmented: 0 };
        installHandlers({ requestCounts });
        const queryClient = client();
        const commits = { priority: 0, action: 0, kpi: 0, attendance: 0 };
        const onRender = (key: keyof typeof commits): ProfilerOnRenderCallback =>
            (_id, phase) => {
                if (phase === 'update') commits[key] += 1;
            };

        render(
            <div>
                <Profiler id="priority" onRender={onRender('priority')}><PriorityList /></Profiler>
                <Profiler id="action" onRender={onRender('action')}><ActionCenter /></Profiler>
                <Profiler id="kpi" onRender={onRender('kpi')}><KpiRow /></Profiler>
                <Profiler id="attendance" onRender={onRender('attendance')}><AttendanceMini /></Profiler>
            </div>,
            { wrapper: wrapper(queryClient, 'owner') },
        );
        expect(await screen.findByText('120.00 EGP')).toBeInTheDocument();
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));

        for (const key of Object.keys(commits) as Array<keyof typeof commits>) {
            commits[key] = 0;
        }

        const currentMonth = getCalendarMonthOffset(new Date(), 0);
        const financialKey = dashboardFinancialRangeQueryOptions({
            from: firstDayOfMonth(currentMonth),
            to: lastDayOfMonth(currentMonth),
        }).queryKey;
        await act(async () => {
            await queryClient.refetchQueries({
                queryKey: financialKey,
                exact: true,
                type: 'active',
            });
        });
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));

        const financeRefreshCommits = { ...commits };
        expect(financeRefreshCommits.priority).toBe(0);
        expect(financeRefreshCommits.action).toBe(0);
        expect(financeRefreshCommits.attendance).toBe(0);
        expect(financeRefreshCommits.kpi).toBe(1);

        for (const key of Object.keys(commits) as Array<keyof typeof commits>) {
            commits[key] = 0;
        }
        server.use(
            http.get('*/api/dashboard/stats', () => HttpResponse.json(statsEnvelope(makeStats({
                active_members: 13,
                today_attendance: 4,
                segmentation: { new: 0, inactive: 1, expiring: 2, expired: 0 },
            })))),
        );
        await act(async () => {
            await queryClient.refetchQueries({
                queryKey: dashboardStatsQueryOptions(todayInCairo(new Date())).queryKey,
                exact: true,
                type: 'active',
            });
        });
        await waitFor(() => expect(screen.getByText('13')).toBeInTheDocument());
        await waitFor(() => expect(queryClient.isFetching()).toBe(0));

        expect(commits.priority).toBe(1);
        expect(commits.action).toBe(1);
        expect(commits.attendance).toBe(1);
        expect(commits.kpi).toBe(1);
        queryClient.clear();
    });
});

describe('dashboard widget recovery and SVG geometry', () => {
    it('renders shared loading, query error with Retry, and empty states', () => {
        const retry = vi.fn();
        render(
            <div>
                <WidgetState state="loading" height={72} />
                <WidgetState state="error" height={72} onRetry={retry} />
                <WidgetState state="empty" height={72} emptyMessage="No rows" />
            </div>,
        );

        expect(screen.getByRole('status')).toHaveTextContent('');
        expect(screen.getByRole('alert')).toHaveTextContent('could not be loaded');
        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
        expect(retry).toHaveBeenCalledOnce();
        expect(screen.getByText('No rows')).toBeInTheDocument();
    });

    it('catches a widget render error without removing its sibling and supports retry', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        function Broken(): JSX.Element {
            throw new Error('render failed');
        }
        render(
            <div>
                <WidgetErrorBoundary><Broken /></WidgetErrorBoundary>
                <p>Sibling remains</p>
            </div>,
        );
        expect(await screen.findByRole('alert')).toHaveTextContent('could not be displayed');
        expect(screen.getByText('Sibling remains')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        errorSpy.mockRestore();
    });

    it('recreates a rejected lazy import on Retry without a page reload', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        let attempts = 0;
        const load = () => {
            attempts += 1;
            if (attempts === 1) return Promise.reject(new Error('chunk failed'));
            return Promise.resolve({ default: () => <p>Lazy widget recovered</p> });
        };
        render(<LazyWidgetSlot load={load} height={360} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
        expect(await screen.findByText('Lazy widget recovered')).toBeInTheDocument();
        expect(attempts).toBe(2);
        errorSpy.mockRestore();
    });

    it.each([360, 440] as const)('uses the %ipx fixed-height fallback while a lazy widget is pending', async (height) => {
        let resolveImport: ((value: { default: () => JSX.Element }) => void) | undefined;
        const load = () => new Promise<{ default: () => JSX.Element }>((resolve) => {
            resolveImport = resolve;
        });
        const classHeight = height === 360 ? 'h-[360px]' : 'h-[440px]';
        const { container, unmount } = render(<LazyWidgetSlot load={load} height={height} />);
        const status = await screen.findByRole('status');
        expect(status.parentElement).toHaveClass('dashboard-widget', classHeight);
        expect(container.querySelector('.dashboard-widget')).toHaveClass(classHeight);
        unmount();
        await act(async () => {
            resolveImport?.({ default: () => <p>loaded</p> });
        });
    });

    it('uses a recovery UI with the App Router reset callback', () => {
        const reset = vi.fn();
        render(<DashboardOverviewError error={new Error('route failed')} reset={reset} />);
        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
        expect(reset).toHaveBeenCalledOnce();
    });

    it('mirrors the seven-day bar geometry in RTL', () => {
        const days = [
            { date: '2026-12-01', total: 1, progress: 'past-reported' as const },
            { date: '2026-12-02', total: 2, progress: 'in-progress' as const },
        ];
        const ltr = buildMiniBarGeometry(days, false);
        const rtl = buildMiniBarGeometry(days, true);

        expect(ltr.map(({ date }) => date)).toEqual(['2026-12-01', '2026-12-02']);
        expect(rtl.map(({ date }) => date)).toEqual(['2026-12-02', '2026-12-01']);
        expect(rtl[0].x).toBe(ltr[0].x);
        expect(ltr[0].progress).toBe('past-reported');
    });
});
