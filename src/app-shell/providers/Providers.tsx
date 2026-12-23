'use client';

import { useCallback, useMemo, useState } from 'react';
import { MantineProvider, type MantineColorsTuple } from '@mantine/core';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { makeQueryClient } from '@/shared/api/queryClient';
import { AuthProvider, type AuthUser } from '@/features/auth/context/AuthProvider';
import { prefetchDashboard } from '@/features/dashboard/api/dashboardQueries';
import { LanguageProvider } from '@/shared/providers/LanguageContext';
import { ThemeProvider, useTheme } from '@/shared/providers/ThemeContext';
import { ToastProvider } from '@/shared/providers/ToastContext';

const theme = {
    fontFamily: 'Inter, sans-serif',
    primaryColor: 'main',
    colors: {
        main: [
            '#f4feea',
            '#cfffab',
            '#c6f486',
            '#95e913',
            '#85f40f',
            '#85f40f',
            '#6cc80a',
            '#549e06',
            '#3d7603',
            '#275001',
        ] as unknown as MantineColorsTuple,
    },
};

function ThemedProviders({ children }) {
    const { isDarkMode } = useTheme();
    const mantineTheme = useMemo(() => theme, []);

    return (
        <MantineProvider
            forceColorScheme={isDarkMode ? 'dark' : 'light'}
            theme={mantineTheme}
        >
            <LanguageProvider>
                <ToastProvider>{children}</ToastProvider>
            </LanguageProvider>
        </MantineProvider>
    );
}

export default function Providers({ children }) {
    const [queryClient] = useState(makeQueryClient);
    const onAuthenticated = useCallback((user: AuthUser) => {
        void prefetchDashboard(queryClient, user.role);
    }, [queryClient]);

    return (
        <QueryClientProvider client={queryClient}>
            <AuthProvider onAuthenticated={onAuthenticated}>
                <ThemeProvider>
                    <ThemedProviders>{children}</ThemedProviders>
                </ThemeProvider>
            </AuthProvider>
            {process.env.NODE_ENV === 'development' && (
                <ReactQueryDevtools initialIsOpen={false} />
            )}
        </QueryClientProvider>
    );
}
