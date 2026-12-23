'use client';

import Dashboard from '@/app-shell/layout/Dashboard';
import { AuthGate } from '@/features/auth/guards/AuthGate';

export default function DashboardShell({ children }) {
    return (
        <AuthGate>
            <Dashboard>{children}</Dashboard>
        </AuthGate>
    );
}
