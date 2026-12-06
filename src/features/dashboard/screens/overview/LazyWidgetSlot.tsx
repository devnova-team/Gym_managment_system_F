'use client';

import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { WidgetErrorBoundary } from '@/shared/components/ui/dashboard/WidgetErrorBoundary';
import { WidgetState } from '@/shared/components/ui/dashboard/WidgetState';
import { useDashboardFinancialHistory } from '@/features/dashboard/hooks/useDashboardFinancialHistory';
import { usePermissions } from '@/features/auth/hooks/usePermissions';

const loadMonthlyFinancial = () => import('@/features/dashboard/screens/overview/widgets/MonthlyFinancialSummary')
    .then(({ MonthlyFinancialSummary }) => ({ default: MonthlyFinancialSummary }));

type LazyLoader = () => Promise<{ default: ComponentType }>;

const heightClasses = {
    360: 'h-[360px]',
    440: 'h-[440px]',
} as const;

export function LazyWidgetSlot({
    load,
    height,
}: {
    load: LazyLoader;
    height: keyof typeof heightClasses;
}) {
    const slotRef = useRef<HTMLDivElement>(null);
    const [visible, setVisible] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const LazyWidget = useMemo(() => lazy(load), [attempt, load]);

    useEffect(() => {
        const element = slotRef.current;
        if (!element) return;
        if (!('IntersectionObserver' in window)) {
            setVisible(true);
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setVisible(true);
                    observer.disconnect();
                }
            },
            { rootMargin: '200px' },
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    return (
        <div ref={slotRef} className="min-w-0">
            {visible ? (
                <WidgetErrorBoundary
                    key={attempt}
                    onRetry={() => setAttempt((current) => current + 1)}
                >
                    <Suspense
                        fallback={
                            <div
                                className={`dashboard-widget ${heightClasses[height]} p-4 sm:p-5`}
                            >
                                <WidgetState state="loading" height={220} />
                            </div>
                        }
                    >
                        <LazyWidget />
                    </Suspense>
                </WidgetErrorBoundary>
            ) : (
                <div aria-hidden="true" className={`dashboard-widget ${heightClasses[height]}`} />
            )}
        </div>
    );
}

export function LazyMonthlyFinancialSlot() {
    const { isOwner } = usePermissions();
    const history = useDashboardFinancialHistory();

    if (
        !isOwner
        || history.some(({ status }) => status === 'forbidden')
        || history.filter(({ status }) => status === 'loaded').length < 2
    ) return null;

    return <LazyWidgetSlot load={loadMonthlyFinancial} height={440} />;
}
