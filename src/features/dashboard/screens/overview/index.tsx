'use client';

import { useContext, type ReactNode } from 'react';
import { AuthContext } from '@/features/auth/context/AuthProvider';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { WidgetErrorBoundary } from '@/shared/components/ui/dashboard/WidgetErrorBoundary';
import { DashboardClockProvider } from '@/features/dashboard/hooks/useDashboardClock';
import { ActionCenter } from '@/features/dashboard/screens/overview/widgets/ActionCenter';
import { DashboardHeader } from '@/features/dashboard/screens/overview/widgets/DashboardHeader';
import { KpiRow } from '@/features/dashboard/screens/overview/widgets/KpiRow';
import { PriorityList } from '@/features/dashboard/screens/overview/widgets/PriorityList';
import {
    LazyMonthlyFinancialSlot,
    LazyWidgetSlot,
} from '@/features/dashboard/screens/overview/LazyWidgetSlot';

const loadAttendance = () => import('@/features/dashboard/screens/overview/widgets/AttendanceMini')
    .then(({ AttendanceMini }) => ({ default: AttendanceMini }));

function IsolatedWidget({ children }: { children: ReactNode }) {
    return <WidgetErrorBoundary>{children}</WidgetErrorBoundary>;
}

function DashboardOverviewContent() {
    const { user } = useContext(AuthContext);
    const { isOwner } = usePermissions();

    return (
        <div className="w-full space-y-5 pb-10">
            <IsolatedWidget>
                <DashboardHeader userName={user?.name} />
            </IsolatedWidget>
            <IsolatedWidget>
                <PriorityList />
            </IsolatedWidget>
            <IsolatedWidget>
                <KpiRow />
            </IsolatedWidget>
            <IsolatedWidget>
                <ActionCenter />
            </IsolatedWidget>
            {isOwner && (
                <div className="grid min-w-0 gap-5 lg:grid-cols-2">
                    <LazyWidgetSlot load={loadAttendance} height={360} />
                    <IsolatedWidget>
                        <LazyMonthlyFinancialSlot />
                    </IsolatedWidget>
                </div>
            )}
        </div>
    );
}

export default function DashboardOverview() {
    return (
        <DashboardClockProvider>
            <DashboardOverviewContent />
        </DashboardClockProvider>
    );
}
