import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSession } from '@/server/auth/session';

vi.mock('@/server/auth/session', () => ({
    getSession: vi.fn(),
}));

import { GET as listGet, POST as expensePost, PUT as expensePut } from '@/app/api/expenses/route';
import { GET as summaryGet } from '@/app/api/expenses/monthly-summary/route';
import {
    DELETE as deleteExpense,
    PATCH as patchExpense,
    PUT as putExpense,
} from '@/app/api/expenses/[id]/route';
import { GET as plansGet } from '@/app/api/plans/route';

const mockedGetSession = vi.mocked(getSession);

const setRole = (role: 'owner' | 'receptionist') => {
    mockedGetSession.mockResolvedValue({
        accessToken: 'test-token',
        user: JSON.stringify({ role }),
    });
};

beforeEach(() => {
    process.env.GYM_API_BASE_URL = 'https://laravel.example.test';
    vi.stubGlobal('fetch', vi.fn());
});

describe('expense BFF routes', () => {
    it('returns 403 for a receptionist and never calls the backend', async () => {
        setRole('receptionist');
        const response = await listGet(new Request('http://app.test/api/expenses'));

        expect(response.status).toBe(403);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(fetch).not.toHaveBeenCalled();
    });

    it('forwards only the clean owner list allow-list', async () => {
        setRole('owner');
        vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
            data: [],
            links: {},
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
            success: true,
            message: 'ok',
        }), { status: 200, headers: { 'content-type': 'application/json' } }));

        const response = await listGet(new Request(
            'http://app.test/api/expenses?category=rent+&from=2026-01-01&to=2026-03-31&page=2&evil=drop',
        ));

        expect(response.status).toBe(200);
        expect(fetch).toHaveBeenCalledOnce();
        const url = vi.mocked(fetch).mock.calls[0][0] as URL;
        expect(url.pathname).toBe('/api/expenses');
        expect(url.search).toBe('?category=rent&from=2026-01-01&to=2026-03-31&page=2');
        expect(response.headers.get('cache-control')).toBe('no-store');
    });

    it('drops invalid category and unknown params but rejects page=abc', async () => {
        setRole('owner');
        vi.mocked(fetch).mockResolvedValue(new Response('{}', { status: 200 }));

        const dropped = await listGet(new Request(
            'http://app.test/api/expenses?category=RENT&evil=drop',
        ));
        expect(dropped.status).toBe(200);
        const url = vi.mocked(fetch).mock.calls[0][0] as URL;
        expect(url.search).toBe('');

        vi.mocked(fetch).mockClear();
        const invalidPage = await listGet(new Request('http://app.test/api/expenses?page=abc'));
        expect(invalidPage.status).toBe(422);
        expect(invalidPage.headers.get('cache-control')).toBe('no-store');
        expect(fetch).not.toHaveBeenCalled();
        await expect(invalidPage.json()).resolves.toMatchObject({
            success: false,
            message: 'Validation failed.',
            errors: { page: expect.any(Array) },
        });
    });

    it('rejects reversed or malformed date ranges without fetch', async () => {
        setRole('owner');
        for (const query of ['from=2026-04-01&to=2026-03-01', 'from=2026-02-30&to=2026-03-01']) {
            const response = await listGet(new Request(`http://app.test/api/expenses?${query}`));
            expect(response.status).toBe(422);
            expect(response.headers.get('cache-control')).toBe('no-store');
        }
        expect(fetch).not.toHaveBeenCalled();
    });

    it.each([
        ['gym_id', { category: 'rent', amount: 12.5, expense_date: '2026-02-28', gym_id: 99, extra: true }],
        ['zero', { category: 'rent', amount: 0, expense_date: '2026-02-28' }],
        ['negative', { category: 'rent', amount: -5, expense_date: '2026-02-28' }],
        ['three-decimal', { category: 'rent', amount: 1.001, expense_date: '2026-02-28' }],
        ['bad-date', { category: 'rent', amount: 1, expense_date: '2026-02-30' }],
        ['bad-category', { category: 'RENT', amount: 1, expense_date: '2026-02-28' }],
    ])('rejects or strips POST payload: %s', async (_name, body) => {
        setRole('owner');
        vi.mocked(fetch).mockResolvedValue(new Response('{}', { status: 201 }));

        const request = new Request('http://app.test/api/expenses', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
        });
        const response = await expensePost(request);

        if (_name === 'gym_id') {
            expect(response.status).toBe(201);
            expect(fetch).toHaveBeenCalledOnce();
            const init = vi.mocked(fetch).mock.calls[0][1] as RequestInit;
            expect(JSON.parse(String(init.body))).toEqual({
                category: 'rent',
                amount: 12.5,
                expense_date: '2026-02-28',
            });
        } else {
            expect(response.status).toBe(422);
            expect(fetch).not.toHaveBeenCalled();
        }
    });

    it('validates monthly summary month and forwards only month', async () => {
        setRole('owner');
        vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
            month: '2026-02',
            total_expenses: 0,
            categories: {},
        }), { status: 200, headers: { 'content-type': 'application/json' } }));

        const valid = await summaryGet(new Request(
            'http://app.test/api/expenses/monthly-summary?month=2026-02&evil=drop',
        ));
        expect(valid.status).toBe(200);
        const url = vi.mocked(fetch).mock.calls[0][0] as URL;
        expect(url.search).toBe('?month=2026-02');
        expect(valid.headers.get('cache-control')).toBe('no-store');

        vi.mocked(fetch).mockClear();
        for (const month of ['2026-13', '2026-02-30', '']) {
            const invalid = await summaryGet(new Request(
                `http://app.test/api/expenses/monthly-summary?month=${month}`,
            ));
            expect(invalid.status).toBe(422);
        }
        expect(fetch).not.toHaveBeenCalled();
    });

    it('returns 405 for unsupported expense methods', async () => {
        setRole('owner');
        for (const response of [
            expensePut(),
            deleteExpense(),
            patchExpense(),
            putExpense(),
        ]) {
            expect(response.status).toBe(405);
            expect(response.headers.get('cache-control')).toBe('no-store');
        }
        expect(fetch).not.toHaveBeenCalled();
    });

    it('passes upstream status and JSON through and forces no-store', async () => {
        setRole('owner');
        const upstreamBody = { success: false, message: 'Forbidden.', errors: { body: ['denied'] } };
        vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify(upstreamBody), {
            status: 403,
            headers: { 'content-type': 'application/json' },
        }));

        const response = await listGet(new Request('http://app.test/api/expenses'));
        expect(response.status).toBe(403);
        await expect(response.json()).resolves.toEqual(upstreamBody);
        expect(response.headers.get('cache-control')).toBe('no-store');
    });
});

describe('additive proxy query override', () => {
    it('keeps plans raw incoming search behavior unchanged', async () => {
        vi.mocked(fetch).mockResolvedValue(new Response('{}', { status: 200 }));
        await plansGet(new Request('http://app.test/api/plans?evil=kept'));

        expect(fetch).toHaveBeenCalledOnce();
        const url = vi.mocked(fetch).mock.calls[0][0] as URL;
        expect(url.search).toBe('?evil=kept');
    });
});
