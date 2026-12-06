import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, renderHook, screen, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MantineProvider } from '@mantine/core';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/features/auth/context/AuthProvider';
import { useExpenses } from '@/features/expenses/screens/Expenses/hooks/useExpenses';
import ExpensesStatsCards from '@/features/expenses/screens/Expenses/components/ExpensesStatsCards';
import { server } from '@/test/server';
import i18n from '@/shared/i18n';

vi.mock('@/shared/hooks/useSearchParams', () => ({
    useSearchParams: () => [
        new URLSearchParams('period=month&year=2026&value=12'),
        vi.fn(),
    ],
}));

const monthlySummaryFixture = {
    success: true,
    message: 'Monthly expenses retrieved successfully.',
    data: {
        month: '2026-12',
        total_expenses: 15035,
        categories: [
            { category: 'salaries', total: '35.00' },
            { category: 'rent', total: '4000.00' },
            { category: 'bills', total: '1000.00' },
            { category: 'maintenance', total: '10000.00' },
        ],
    },
};

const ownerContext = {
    isAuthenticated: true,
    isReady: true,
    user: {
        id: '1',
        name: 'Test Owner',
        email: null,
        role: 'owner',
        gym_id: '1',
    },
    login: () => true,
    logout: async () => {},
    isOwner: true,
};

function createWrapper(queryClient: QueryClient) {
    return ({ children }: { children: ReactNode }) => createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(AuthContext.Provider, { value: ownerContext }, children),
    );
}

describe('monthly expense summary composition', () => {
    beforeEach(async () => {
        await i18n.changeLanguage('en');
        vi.stubGlobal('matchMedia', vi.fn((media: string) => ({
            matches: false,
            media,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })));
    });

    it('normalizes the real monthly-summary response before composing totals and top category', async () => {
        const requestedMonths: Array<string | null> = [];
        server.use(
            http.get('*/api/expenses', () => HttpResponse.json({
                success: true,
                message: 'Expenses retrieved successfully.',
                data: [],
                links: {},
                meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
            })),
            http.get('*/api/expenses/monthly-summary', ({ request }) => {
                requestedMonths.push(new URL(request.url).searchParams.get('month'));
                return HttpResponse.json(monthlySummaryFixture);
            }),
        );

        const queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false, gcTime: Infinity } },
        });
        const { result, unmount } = renderHook(() => useExpenses(), {
            wrapper: createWrapper(queryClient),
        });

        await waitFor(() => expect(result.current.stats).not.toBeNull());
        expect(requestedMonths).toEqual(['2026-12']);
        expect(result.current.stats?.totalMinor).toBe(1503500n);
        expect(result.current.categoryTotals).toEqual({
            rent: '4000.00',
            salaries: '35.00',
            bills: '1000.00',
            maintenance: '10000.00',
            other: '0.00',
        });
        expect(result.current.stats?.topCategory).toBe('maintenance');
        expect(result.current.stats?.topCategoryMinor).toBe(1000000n);

        render(
            <MantineProvider>
                <ExpensesStatsCards
                    stats={result.current.stats}
                    isDarkMode={false}
                    periodLabel="December 2026"
                />
            </MantineProvider>,
        );
        expect(screen.getByText('Maintenance')).toBeInTheDocument();
        expect(screen.getByText('15,035.00 EGP')).toBeInTheDocument();
        expect(screen.getByText('10,000.00 EGP · 66.5%')).toBeInTheDocument();

        unmount();
        queryClient.clear();
    });

    it('shows a dash for the top category when all totals are zero', () => {
        render(
            <MantineProvider>
                <ExpensesStatsCards
                    stats={{
                        totalMinor: 0n,
                        topCategory: 'other',
                        topCategoryMinor: 0n,
                    }}
                    isDarkMode={false}
                    periodLabel="December 2026"
                />
            </MantineProvider>,
        );

        expect(screen.getByText('—')).toBeInTheDocument();
        expect(screen.getAllByText('0.00 EGP')).toHaveLength(2);
    });
});
