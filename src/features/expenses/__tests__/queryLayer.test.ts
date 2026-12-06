import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { apiRequest } from '@/shared/api/httpClient';
import {
    SummaryConcurrencyLimiter,
    expenseListQueryOptions,
    monthlySummaryQueryOptions,
    useCreateExpenseMutation,
} from '@/features/expenses/api/expensesQueries';

vi.mock('@/shared/api/httpClient', () => ({
    apiRequest: vi.fn(),
}));

const mockedApiRequest = vi.mocked(apiRequest);

describe('expense query options', () => {
    it('uses equivalent deterministic keys and required cache options', () => {
        const first = expenseListQueryOptions({ category: 'rent', page: 1 });
        const second = expenseListQueryOptions({ category: 'rent', page: 1 });
        expect(first.queryKey).toEqual(second.queryKey);
        expect(first.staleTime).toBe(Infinity);
        expect(first.gcTime).toBe(30 * 60 * 1000);
        expect(first.refetchOnMount).toBe(true);

        const summary = monthlySummaryQueryOptions('2026-11');
        expect(summary.queryKey).toEqual([
            'expenses',
            'monthly-summary',
            { month: '2026-11' },
        ]);
        expect(summary.staleTime).toBe(Infinity);
        expect(summary.gcTime).toBe(2 * 60 * 60 * 1000);
        expect(summary.refetchOnMount).toBe(true);
        expect(summary.retry).toBe(false);
    });

    it('keeps previous data and uses cache-only disabled options', () => {
        const options = expenseListQueryOptions({ page: 2 });
        expect(options.placeholderData).toBeDefined();
        expect(monthlySummaryQueryOptions('2026-11', { enabled: false }).enabled).toBe(false);
        expect(monthlySummaryQueryOptions('2026-11', { enabled: false }).queryKey).toEqual([
            'expenses',
            'monthly-summary',
            { month: '2026-11' },
        ]);
    });
});

describe('summary concurrency', () => {
    it('never exceeds four in-flight tasks', async () => {
        const limiter = new SummaryConcurrencyLimiter(4);
        let active = 0;
        let maxActive = 0;
        const resolvers: Array<() => void> = [];

        const tasks = Array.from({ length: 8 }, () => limiter.run(() => {
            active += 1;
            maxActive = Math.max(maxActive, active);
            return new Promise<void>((resolve) => resolvers.push(() => {
                active -= 1;
                resolve();
            }));
        }));

        await Promise.resolve();
        expect(maxActive).toBe(4);
        for (let batch = 0; batch < 2; batch += 1) {
            resolvers.splice(0).forEach((resolve) => resolve());
            await new Promise((resolve) => setTimeout(resolve, 0));
        }
        await Promise.all(tasks);
        expect(maxActive).toBe(4);
    });
});

describe('create mutation', () => {
    it('shares concurrent creates and invalidates only affected cache roots', async () => {
        mockedApiRequest.mockResolvedValue({
            success: true,
            message: 'Created',
            data: {
                id: 1,
                gym_id: 1,
                category: 'rent',
                amount: '10.00',
                expense_date: '2026-11-15',
                notes: null,
                created_at: '2026-11-15',
                updated_at: '2026-11-15',
            },
        });

        const queryClient = new QueryClient();
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
        const wrapper = ({ children }: { children: ReactNode }) =>
            createElement(QueryClientProvider, { client: queryClient }, children);
        const { result } = renderHook(() => useCreateExpenseMutation(), { wrapper });
        const input = {
            category: 'rent' as const,
            amount: 10,
            expense_date: '2026-11-15',
        };

        let first: Promise<unknown>;
        let second: Promise<unknown>;
        await act(async () => {
            first = result.current.createExpense(input);
            second = result.current.createExpense(input);
            await Promise.all([first, second]);
        });

        expect(first).toBe(second);
        expect(mockedApiRequest).toHaveBeenCalledOnce();
        expect(invalidateSpy).toHaveBeenCalledTimes(1);

        const roots = invalidateSpy.mock.calls.map(([options]) => options.queryKey);
        expect(roots).toContainEqual(['expenses', 'list']);
        expect(roots).not.toContainEqual(['reports']);
    });
});
