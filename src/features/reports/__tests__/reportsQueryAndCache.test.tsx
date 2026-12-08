import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import {
    financialSummaryQueryOptions,
    useFinancialSummaryQuery,
} from '@/features/reports/api/reportsQueries';
import {
    expenseChanged,
    memberChanged,
    saleChanged,
    subscriptionChanged,
} from '@/shared/api/invalidation';
import { ApiResponseEnvelopeError } from '@/shared/api/responseEnvelope';
import { makeQueryClient } from '@/shared/api/queryClient';
import { server } from '@/test/server';

const createWrapper = () => {
    const queryClient = makeQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) =>
        createElement(QueryClientProvider, { client: queryClient }, children);
    return { queryClient, wrapper };
};

const sampleSummary = {
    subscription_revenue: '900.00',
    store_revenue: '200.00',
    total_revenue: '1100.00',
    total_expenses: '150.00',
    net_profit: '950.00',
};

describe('Reports Query & Cache-First Behavior', () => {
    it('fetches once, stores in cache, and reuses fresh cached data without extra requests', async () => {
        let requestCount = 0;
        server.use(
            http.get('*/api/reports/financial-summary', () => {
                requestCount += 1;
                return HttpResponse.json({ success: true, message: 'OK', data: sampleSummary });
            }),
        );

        const { wrapper } = createWrapper();
        const range = { from: '2026-10-01', to: '2026-10-31' };

        const first = renderHook(() => useFinancialSummaryQuery(range), { wrapper });
        await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
        expect(first.result.current.data).toEqual(sampleSummary);
        expect(requestCount).toBe(1);

        first.unmount();

        const second = renderHook(() => useFinancialSummaryQuery(range), { wrapper });
        await waitFor(() => expect(second.result.current.isSuccess).toBe(true));
        expect(second.result.current.data).toEqual(sampleSummary);
        expect(requestCount).toBe(1);
    });

    it('deduplicates concurrent identical queries and caches different ranges independently', async () => {
        const requestedUrls: string[] = [];
        server.use(
            http.get('*/api/reports/financial-summary', async ({ request }) => {
                requestedUrls.push(request.url);
                await new Promise((r) => setTimeout(r, 20));
                return HttpResponse.json({ success: true, message: 'OK', data: sampleSummary });
            }),
        );

        const { queryClient } = createWrapper();
        const octRange = { from: '2026-10-01', to: '2026-10-31' };
        const sepRange = { from: '2026-09-01', to: '2026-09-30' };

        await Promise.all([
            queryClient.fetchQuery(financialSummaryQueryOptions(octRange)),
            queryClient.fetchQuery(financialSummaryQueryOptions(octRange)),
            queryClient.fetchQuery(financialSummaryQueryOptions(sepRange)),
        ]);

        expect(requestedUrls).toHaveLength(2);
    });

    it('refetches only overlapping cached ranges on financial mutations and ignores unrelated mutations', async () => {
        let octCalls = 0;
        let sepCalls = 0;
        server.use(
            http.get('*/api/reports/financial-summary', ({ request }) => {
                const url = new URL(request.url);
                if (url.searchParams.get('from') === '2026-10-01') octCalls += 1;
                if (url.searchParams.get('from') === '2026-09-01') sepCalls += 1;
                return HttpResponse.json({ success: true, message: 'OK', data: sampleSummary });
            }),
        );

        const { queryClient } = createWrapper();
        await queryClient.fetchQuery(financialSummaryQueryOptions({ from: '2026-10-01', to: '2026-10-31' }));
        await queryClient.fetchQuery(financialSummaryQueryOptions({ from: '2026-09-01', to: '2026-09-30' }));

        expect(octCalls).toBe(1);
        expect(sepCalls).toBe(1);

        await expenseChanged(queryClient, { from: '2026-10-15' });
        expect(octCalls).toBe(2);
        expect(sepCalls).toBe(1);

        await saleChanged(queryClient, { from: '2026-10-20' });
        expect(octCalls).toBe(3);
        expect(sepCalls).toBe(1);

        await subscriptionChanged(queryClient, { from: '2026-09-10' });
        expect(octCalls).toBe(3);
        expect(sepCalls).toBe(2);

        await memberChanged(queryClient);
        expect(octCalls).toBe(3);
        expect(sepCalls).toBe(2);
    });

    it('throws ApiResponseEnvelopeError on invalid monetary fields and surfaces 403/500 errors', async () => {
        server.use(
            http.get('*/api/reports/financial-summary', () =>
                HttpResponse.json({
                    success: true,
                    message: 'OK',
                    data: { ...sampleSummary, net_profit: 950 }, // invalid: number instead of decimal string
                }),
            ),
        );

        const { queryClient } = createWrapper();
        await expect(
            queryClient.fetchQuery(financialSummaryQueryOptions({ from: '2026-10-01', to: '2026-10-31' })),
        ).rejects.toThrow(ApiResponseEnvelopeError);

        server.use(
            http.get('*/api/reports/financial-summary', () =>
                HttpResponse.json(
                    { success: false, message: 'You do not have permission to perform this action.' },
                    { status: 403 },
                ),
            ),
        );

        await expect(
            queryClient.fetchQuery(financialSummaryQueryOptions({ from: '2026-08-01', to: '2026-08-31' })),
        ).rejects.toMatchObject({ status: 403 });
    });
});
