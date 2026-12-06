'use client';

import { useTranslation } from 'react-i18next';
import { useDashboardStats } from '@/features/dashboard/hooks/useDashboardStats';
import { useLanguage } from '@/shared/providers/LanguageContext';
import { MiniBars } from '@/shared/components/ui/dashboard/MiniBars';
import { WidgetCard } from '@/shared/components/ui/dashboard/WidgetCard';
import { WidgetState } from '@/shared/components/ui/dashboard/WidgetState';

function formatDate(date: string, language: string) {
    return new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-EG', {
        month: 'numeric',
        day: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00Z`));
}

export function AttendanceMini() {
    const { t } = useTranslation();
    const { language } = useLanguage();
    const stats = useDashboardStats();

    if (stats.isPending && !stats.data) {
        return (
            <WidgetCard title={t('dashboard.overview.attendance.title')} className="min-h-[360px]">
                <WidgetState state="loading" height={180} />
            </WidgetCard>
        );
    }
    if (stats.isError && !stats.data) {
        return (
            <WidgetCard title={t('dashboard.overview.attendance.title')} className="min-h-[360px]">
                <WidgetState state="error" height={160} onRetry={() => { void stats.refetch(); }} />
            </WidgetCard>
        );
    }

    const window = stats.data?.attendanceWindow;
    if (!window) {
        return (
            <WidgetCard title={t('dashboard.overview.attendance.title')} className="min-h-[360px]">
                <WidgetState state="empty" height={160} />
            </WidgetCard>
        );
    }

    const isRTL = language === 'ar';
    const daysSummary = window.days
        .map((day) => `${formatDate(day.date, language)}: ${new Intl.NumberFormat(isRTL ? 'ar-EG' : 'en-EG').format(day.total)}`)
        .join(', ');
    const average = window.completedDayAverage.status === 'ready'
        ? window.completedDayAverage.average
        : undefined;
    const averageText = average === undefined
        ? t('dashboard.overview.attendance.averageUnavailable')
        : t('dashboard.overview.attendance.average', {
            value: new Intl.NumberFormat(isRTL ? 'ar-EG' : 'en-EG', { maximumFractionDigits: 1 }).format(average),
        });
    const label = t('dashboard.overview.attendance.chartLabel');
    const dataSummary = t('dashboard.overview.attendance.dataSummary', {
        days: daysSummary,
        average: averageText,
    });

    return (
        <WidgetCard title={t('dashboard.overview.attendance.title')} className="min-h-[360px]">
            <p className="dashboard-widget-muted mb-2 text-sm">
                {t('dashboard.overview.attendance.description')}
            </p>
            <MiniBars
                days={window.days}
                average={average}
                isRTL={isRTL}
                label={label}
                dataSummary={dataSummary}
            />
            <p className="dashboard-widget-muted mt-2 text-sm">{dataSummary}</p>
            {stats.dataUpdatedAt > 0 && (
                <p className="dashboard-widget-muted mt-1 text-xs">
                    {t('dashboard.overview.attendance.snapshotNote', {
                        time: new Intl.DateTimeFormat(isRTL ? 'ar-EG' : 'en-EG', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hourCycle: 'h23',
                        }).format(new Date(stats.dataUpdatedAt)),
                    })}
                </p>
            )}
        </WidgetCard>
    );
}
