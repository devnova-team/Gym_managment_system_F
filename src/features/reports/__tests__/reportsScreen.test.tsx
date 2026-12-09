import { QueryClientProvider } from '@tanstack/react-query';
import { MantineProvider } from '@mantine/core';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/shared/providers/ThemeContext';
import { makeQueryClient } from '@/shared/api/queryClient';
import { server } from '@/test/server';
import Reports from '@/features/reports/screens/Reports';

let mockSearchParams = new URLSearchParams();

vi.mock('@/shared/hooks/useSearchParams', () => ({
    useSearchParams: () => [
        mockSearchParams,
        (updater: URLSearchParams | ((prev: URLSearchParams) => URLSearchParams)) => {
            mockSearchParams = typeof updater === 'function' ? updater(mockSearchParams) : updater;
        },
    ],
}));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, fallbackOrOpts?: string | { defaultValue?: string; [k: string]: unknown }) => {
            if (typeof fallbackOrOpts === 'string') return fallbackOrOpts;
            if (fallbackOrOpts && typeof fallbackOrOpts.defaultValue === 'string') {
                return Object.entries(fallbackOrOpts).reduce(
                    (acc, [k, v]) => (k === 'defaultValue' ? acc : acc.replace(`{{${k}}}`, String(v))),
                    fallbackOrOpts.defaultValue,
                );
            }
            return key;
        },
        i18n: { dir: () => 'ltr', language: 'en' },
    }),
}));

const renderReports = () => {
    const queryClient = makeQueryClient();
    const Wrapper = ({ children }: { children: ReactNode }) =>
        createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(
                ThemeProvider,
                null,
                createElement(MantineProvider, null, children),
            ),
        );
    return { queryClient, ...render(createElement(Reports), { wrapper: Wrapper }) };
};

describe('Reports Screen UI & Edge Cases', () => {
    beforeEach(() => {
        mockSearchParams = new URLSearchParams();
        Object.defineProperty(window, 'matchMedia', {
            writable: true,
            value: vi.fn().mockImplementation((query: string) => ({
                matches: false,
                media: query,
                onchange: null,
                addListener: vi.fn(),
                removeListener: vi.fn(),
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                dispatchEvent: vi.fn(),
            })),
        });
    });

    it('renders KPI cards, financial statement table, and pending category breakdown', async () => {
        server.use(
            http.get('*/api/reports/financial-summary', () =>
                HttpResponse.json({
                    success: true,
                    message: 'OK',
                    data: {
                        subscription_revenue: '900.00',
                        store_revenue: '200.00',
                        total_revenue: '1100.00',
                        total_expenses: '150.00',
                        net_profit: '950.00',
                    },
                }),
            ),
        );

        renderReports();

        await waitFor(() => {
            expect(screen.getByText('Executive Financial Summary')).toBeInTheDocument();
            expect(screen.getAllByText(/1,100\.00 EGP/).length).toBeGreaterThan(0);
            expect(screen.getAllByText(/950\.00 EGP/).length).toBeGreaterThan(0);
            expect(screen.getByText('86.3%')).toBeInTheDocument();
            expect(screen.getByText('Pending Backend Integration')).toBeInTheDocument();
        });
    });

    it('renders empty state when all financial metrics are 0.00', async () => {
        server.use(
            http.get('*/api/reports/financial-summary', () =>
                HttpResponse.json({
                    success: true,
                    message: 'OK',
                    data: {
                        subscription_revenue: '0.00',
                        store_revenue: '0.00',
                        total_revenue: '0.00',
                        total_expenses: '0.00',
                        net_profit: '0.00',
                    },
                }),
            ),
        );

        renderReports();

        await waitFor(() => {
            expect(screen.getByText('No financial activity for this period')).toBeInTheDocument();
        });
    });

    it('handles negative net profit with zero revenue safely (N/A margin)', async () => {
        server.use(
            http.get('*/api/reports/financial-summary', () =>
                HttpResponse.json({
                    success: true,
                    message: 'OK',
                    data: {
                        subscription_revenue: '0.00',
                        store_revenue: '0.00',
                        total_revenue: '0.00',
                        total_expenses: '300.00',
                        net_profit: '-300.00',
                    },
                }),
            ),
        );

        renderReports();

        await waitFor(() => {
            expect(screen.getAllByText(/-300\.00 EGP/).length).toBeGreaterThan(0);
            expect(screen.getByText('N/A')).toBeInTheDocument();
        });
    });

    it('renders actionable error state and retries on button click', async () => {
        let shouldFail = true;
        server.use(
            http.get('*/api/reports/financial-summary', () => {
                if (shouldFail) {
                    return HttpResponse.json(
                        { success: false, message: 'Server error' },
                        { status: 500 },
                    );
                }
                return HttpResponse.json({
                    success: true,
                    message: 'OK',
                    data: {
                        subscription_revenue: '500.00',
                        store_revenue: '0.00',
                        total_revenue: '500.00',
                        total_expenses: '100.00',
                        net_profit: '400.00',
                    },
                });
            }),
        );

        renderReports();

        await waitFor(() => {
            expect(screen.getByText('Server error')).toBeInTheDocument();
        }, { timeout: 5000 });

        shouldFail = false;
        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

        await waitFor(() => {
            expect(screen.getAllByText(/400\.00 EGP/).length).toBeGreaterThan(0);
        });
    });

    it('loads and displays a custom range from URL parameters', async () => {
        mockSearchParams = new URLSearchParams(
            'period=custom&from=2026-12-01&to=2026-12-31',
        );
        let requestedFrom: string | null = null;
        let requestedTo: string | null = null;

        server.use(
            http.get('*/api/reports/financial-summary', ({ request }) => {
                const url = new URL(request.url);
                requestedFrom = url.searchParams.get('from');
                requestedTo = url.searchParams.get('to');
                return HttpResponse.json({
                    success: true,
                    message: 'OK',
                    data: {
                        subscription_revenue: '900.00',
                        store_revenue: '200.00',
                        total_revenue: '1100.00',
                        total_expenses: '150.00',
                        net_profit: '950.00',
                    },
                });
            }),
        );

        renderReports();

        await waitFor(() => {
            expect(requestedFrom).toBe('2026-12-01');
            expect(requestedTo).toBe('2026-12-31');
            expect(screen.getByText('2026-12-01 → 2026-12-31')).toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'Download PDF' })).toBeEnabled();
            expect(screen.queryByRole('button', { name: /CSV/i })).not.toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
        expect(await screen.findByText('العربية')).toBeInTheDocument();
        expect(screen.getByText('English')).toBeInTheDocument();
    });
});
