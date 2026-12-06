'use client';

import { useTranslation } from 'react-i18next';
import { WidgetCard } from '@/shared/components/ui/dashboard/WidgetCard';

export function DashboardHeader({ userName }: { userName?: string | null }) {
    const { t } = useTranslation();
    const name = userName?.trim();

    return (
        <WidgetCard className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
                <h1 className="text-xl font-bold sm:text-2xl">
                    {name
                        ? t('dashboard.overview.greeting', { name })
                        : t('dashboard.overview.title')}
                </h1>
                <p className="dashboard-widget-muted mt-1 text-sm">
                    {t('dashboard.overview.subtitle')}
                </p>
            </div>
        </WidgetCard>
    );
}
