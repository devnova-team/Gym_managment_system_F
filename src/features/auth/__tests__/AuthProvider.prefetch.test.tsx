import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import Cookies from 'js-cookie';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/features/auth/context/AuthProvider';
import useAuth from '@/features/auth/hooks/useAuth';
import { server } from '@/test/server';

const createWrapper = (
    queryClient: QueryClient,
    onAuthenticated: (user: { role: string | null }) => void,
) => ({ children }: { children: ReactNode }) => createElement(
    QueryClientProvider,
    { client: queryClient },
    createElement(AuthProvider, { onAuthenticated, children }),
);

describe('AuthProvider authenticated callback', () => {
    it('calls onAuthenticated when restoring a saved authenticated session', async () => {
        Cookies.set('user', JSON.stringify({
            id: '1',
            name: 'Owner',
            email: null,
            role: 'owner',
            gym_id: '1',
        }));
        Cookies.set('isAuthenticated', 'true');
        const queryClient = new QueryClient();
        const onAuthenticated = vi.fn();

        const { result, unmount } = renderHook(() => useAuth(), {
            wrapper: createWrapper(queryClient, onAuthenticated),
        });
        await waitFor(() => expect(result.current.isReady).toBe(true));

        expect(onAuthenticated).toHaveBeenCalledOnce();
        expect(onAuthenticated).toHaveBeenCalledWith(expect.objectContaining({ role: 'owner' }));
        unmount();
        queryClient.clear();
        Cookies.remove('user');
        Cookies.remove('isAuthenticated');
    });

    it('clears the QueryClient and calls onAuthenticated on login, then clears on logout', async () => {
        server.use(
            http.post('*/api/auth/logout', () => HttpResponse.json({ success: true })),
        );
        const queryClient = new QueryClient();
        queryClient.setQueryData(['cached'], 'old session');
        const onAuthenticated = vi.fn();
        const { result, unmount } = renderHook(() => useAuth(), {
            wrapper: createWrapper(queryClient, onAuthenticated),
        });
        await waitFor(() => expect(result.current.isReady).toBe(true));

        act(() => {
            expect(result.current.login({
                success: true,
                data: { role: 'receptionist', gym_id: 2 },
            })).toBe(true);
        });
        expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
        expect(onAuthenticated).toHaveBeenCalledWith(expect.objectContaining({
            role: 'receptionist',
            gym_id: 2,
        }));

        await act(async () => result.current.logout());
        expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
        expect(result.current.isAuthenticated).toBe(false);

        unmount();
        queryClient.clear();
        Cookies.remove('user');
        Cookies.remove('isAuthenticated');
    });
});
