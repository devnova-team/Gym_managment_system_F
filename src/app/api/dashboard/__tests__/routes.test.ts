import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSession } from '@/server/auth/session';

vi.mock('@/server/auth/session', () => ({
    getSession: vi.fn(),
}));

import {
    DELETE as statsDelete,
    GET as statsGet,
    HEAD as statsHead,
    OPTIONS as statsOptions,
    PATCH as statsPatch,
    POST as statsPost,
    PUT as statsPut,
} from '@/app/api/dashboard/stats/route';
import {
    DELETE as financialDelete,
    GET as financialGet,
    HEAD as financialHead,
    OPTIONS as financialOptions,
    PATCH as financialPatch,
    POST as financialPost,
    PUT as financialPut,
} from '@/app/api/reports/financial-summary/route';
import {
    DELETE as remindersDelete,
    GET as remindersGet,
    HEAD as remindersHead,
    OPTIONS as remindersOptions,
    PATCH as remindersPatch,
    POST as remindersPost,
    PUT as remindersPut,
} from '@/app/api/reminders/route';
import {
    DELETE as segmentedDelete,
    GET as segmentedGet,
    HEAD as segmentedHead,
    OPTIONS as segmentedOptions,
    PATCH as segmentedPatch,
    POST as segmentedPost,
    PUT as segmentedPut,
} from '@/app/api/members/segmented/route';
import { GET as plansGet } from '@/app/api/plans/route';

const mockedGetSession = vi.mocked(getSession);

function setRole(role: 'owner' | 'receptionist') {
    mockedGetSession.mockResolvedValue({
        accessToken: 'test-token',
        user: JSON.stringify({ role }),
    });
}

function mockUpstream(status = 200, body: unknown = { success: true }) {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify(body), {
        status,
        headers: {
            'content-type': 'application/json',
            'cache-control': 'public, max-age=300',
        },
    }));
}

function upstreamUrl() {
    return vi.mocked(fetch).mock.calls[0][0] as URL;
}

beforeEach(() => {
    process.env.GYM_API_BASE_URL = 'https://laravel.example.test';
    vi.stubGlobal('fetch', vi.fn());
});

describe('GET /api/dashboard/stats', () => {
    it.each(['owner', 'receptionist'] as const)('allows %s and drops every query parameter', async (role) => {
        setRole(role);
        mockUpstream();

        const response = await statsGet(new Request('http://app.test/api/dashboard/stats?day=evil&extra=drop'));

        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(fetch).toHaveBeenCalledOnce();
        expect(upstreamUrl().pathname).toBe('/api/dashboard/stats');
        expect(upstreamUrl().search).toBe('');
    });
});

describe('GET /api/reports/financial-summary', () => {
    it('forbids a receptionist before validation or backend access', async () => {
        setRole('receptionist');

        const response = await financialGet(new Request('http://app.test/api/reports/financial-summary'));

        expect(response.status).toBe(403);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(fetch).not.toHaveBeenCalled();
    });

    it('forwards only the validated from/to query parameters', async () => {
        setRole('owner');
        mockUpstream();

        const response = await financialGet(new Request(
            'http://app.test/api/reports/financial-summary?from=2026-01-01&to=2026-01-31&day=drop',
        ));

        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(upstreamUrl().search).toBe('?from=2026-01-01&to=2026-01-31');
    });

    it.each([
        ['', { from: ['finance.errors.dateRequired'], to: ['finance.errors.dateRequired'] }],
        ['to=2026-01-31', { from: ['finance.errors.dateRequired'] }],
        ['from=2026-01-01', { to: ['finance.errors.dateRequired'] }],
        ['from=2026-02-30&to=2026-03-01', { from: ['finance.errors.dateInvalid'] }],
        ['from=2026-03-01&to=2026-02-28', { from: ['finance.errors.dateRangeInvalid'] }],
        ['from=2026-01-01&from=2026-01-02&to=2026-01-31', { from: ['finance.errors.dateInvalid'] }],
    ])('rejects invalid date query %s without forwarding', async (query, errors) => {
        setRole('owner');

        const response = await financialGet(new Request(
            `http://app.test/api/reports/financial-summary${query ? `?${query}` : ''}`,
        ));

        expect(response.status).toBe(422);
        expect(response.headers.get('cache-control')).toBe('no-store');
        await expect(response.json()).resolves.toMatchObject({
            success: false,
            message: 'Validation failed.',
            errors,
        });
        expect(fetch).not.toHaveBeenCalled();
    });
});

describe('GET /api/reminders', () => {
    it('forbids a receptionist without calling the backend', async () => {
        setRole('receptionist');

        const response = await remindersGet(new Request('http://app.test/api/reminders?status=due'));

        expect(response.status).toBe(403);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(fetch).not.toHaveBeenCalled();
    });

    it.each([
        ['status=due&unknown=drop', '?status=due'],
        ['status=upcoming', '?status=upcoming'],
        ['unknown=drop', ''],
    ])('forwards only an allowed optional status: %s', async (query, expectedSearch) => {
        setRole('owner');
        mockUpstream();

        const response = await remindersGet(new Request(`http://app.test/api/reminders?${query}`));

        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(upstreamUrl().search).toBe(expectedSearch);
    });

    it.each(['status=bad', 'status=', 'status=due&status=upcoming'])(
        'rejects unknown or duplicate status %s without forwarding',
        async (query) => {
            setRole('owner');

            const response = await remindersGet(new Request(`http://app.test/api/reminders?${query}`));

            expect(response.status).toBe(422);
            expect(response.headers.get('cache-control')).toBe('no-store');
            await expect(response.json()).resolves.toMatchObject({
                success: false,
                message: 'Validation failed.',
                errors: { status: ['reminders.errors.statusInvalid'] },
            });
            expect(fetch).not.toHaveBeenCalled();
        },
    );
});

describe('GET /api/members/segmented', () => {
    it.each(['owner', 'receptionist'] as const)('allows %s and drops query parameters', async (role) => {
        setRole(role);
        mockUpstream();

        const response = await segmentedGet(new Request(
            'http://app.test/api/members/segmented?segment=expired&extra=drop',
        ));

        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(upstreamUrl().pathname).toBe('/api/members/segmented');
        expect(upstreamUrl().search).toBe('');
    });
});

describe('BFF response and method behavior', () => {
    it.each([
        [401, { message: 'Unauthenticated.' }],
        [403, { message: 'Forbidden.' }],
        [422, { message: 'Upstream validation error.', errors: { from: ['invalid'] } }],
        [503, { message: 'Unavailable.' }],
    ])('preserves upstream %s status and body while forcing no-store', async (status, body) => {
        setRole('owner');
        mockUpstream(status, body);

        const response = await remindersGet(new Request('http://app.test/api/reminders'));

        expect(response.status).toBe(status);
        expect(response.headers.get('cache-control')).toBe('no-store');
        await expect(response.json()).resolves.toEqual(body);
    });

    it('returns no-store 405 responses for methods other than GET', async () => {
        const handlers = [
            statsPost, statsPut, statsPatch, statsDelete, statsHead, statsOptions,
            financialPost, financialPut, financialPatch, financialDelete, financialHead, financialOptions,
            remindersPost, remindersPut, remindersPatch, remindersDelete, remindersHead, remindersOptions,
            segmentedPost, segmentedPut, segmentedPatch, segmentedDelete, segmentedHead, segmentedOptions,
        ];

        for (const handler of handlers) {
            const response = handler();
            expect(response.status).toBe(405);
            expect(response.headers.get('allow')).toBe('GET');
            expect(response.headers.get('cache-control')).toBe('no-store');
        }
        expect(fetch).not.toHaveBeenCalled();
    });

    it('keeps existing plans callers on the original raw-search behavior', async () => {
        mockUpstream();

        await plansGet(new Request('http://app.test/api/plans?day=kept'));

        expect(upstreamUrl().search).toBe('?day=kept');
    });
});
