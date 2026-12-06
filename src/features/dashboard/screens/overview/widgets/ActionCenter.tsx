'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import type { DashboardSegment } from '@/features/dashboard/types';
import { dashboardSegmentUrl } from '@/features/dashboard/domain/urls';
import { useDashboardStats } from '@/features/dashboard/hooks/useDashboardStats';
import { useDashboardSegmentIntentPrefetch } from '@/features/dashboard/hooks/useDashboardSegmentIntentPrefetch';
import { WidgetCard } from '@/shared/components/ui/dashboard/WidgetCard';
import { WidgetState } from '@/shared/components/ui/dashboard/WidgetState';

const segmentNames: DashboardSegment[] = ['new', 'expiring', 'inactive', 'expired'];

export function ActionCenter() {
    const { t, i18n } = useTranslation();
    const stats = useDashboardStats();
    const prefetch = useDashboardSegmentIntentPrefetch();
    const locale = i18n.language.toLowerCase().startsWith('ar') ? 'ar-EG' : 'en-EG';

    if (stats.isPending && !stats.data) {
        return (
            <WidgetCard title={t('dashboard.overview.actionCenter.title')}>
                <WidgetState state="loading" height={120} />
            </WidgetCard>
        );
    }
    if (stats.isError && !stats.data) {
        return (
            <WidgetCard title={t('dashboard.overview.actionCenter.title')}>
                <WidgetState state="error" height={100} onRetry={() => { void stats.refetch(); }} />
            </WidgetCard>
        );
    }

    return (
        <WidgetCard title={t('dashboard.overview.actionCenter.title')}>
            <ul className="grid gap-3 sm:grid-cols-2">
                {segmentNames.map((segment) => {
                    const count = stats.data?.segmentation?.[segment];
                    const countLabel = typeof count === 'number' && Number.isFinite(count) && count >= 0
                        ? new Intl.NumberFormat(locale).format(count)
                        : t('dashboard.overview.actionCenter.countUnavailable');

                    return (
                        <li key={segment}>
                            <Link
                                href={dashboardSegmentUrl(segment)}
                                className="dashboard-focus flex min-h-20 items-center justify-between gap-3 rounded-xl border border-[var(--dashboard-widget-border)] p-4 no-underline"
                                {...prefetch}
                            >
                                <span className="font-semibold">
                                    {t(`dashboard.overview.segments.${segment}`)}
                                </span>
                                <span className="text-xl font-bold tabular-nums">
                                    {countLabel}
                                </span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </WidgetCard>
    );
}
