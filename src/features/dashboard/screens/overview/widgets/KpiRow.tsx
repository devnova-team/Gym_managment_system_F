'use client';

import { useTranslation } from 'react-i18next';
import { useDashboardStats } from '@/features/dashboard/hooks/useDashboardStats';
import {
    isDashboardFinanceForbidden,
    useDashboardFinancialSummary,
} from '@/features/dashboard/hooks/useDashboardFinancial';
import { useDashboardPreviousMonth } from '@/features/dashboard/hooks/useDashboardPreviousMonth';
import { useDashboardRefresh } from '@/features/dashboard/hooks/useDashboardRefresh';
import { formatEgpMoney } from '@/shared/utils/money';
import { WidgetCard } from '@/shared/components/ui/dashboard/WidgetCard';
import { StatCard } from '@/shared/components/ui/dashboard/StatCard';
import { WidgetState } from '@/shared/components/ui/dashboard/WidgetState';
import { usePermissions } from '@/features/auth/hooks/usePermissions';

function formatNumber(value: number, language: string) {
    return new Intl.NumberFormat(language === 'ar' ? 'ar-EG' : 'en-EG').format(value);
}

function formatUpdatedAt(date: Date | null, language: string) {
    if (!date) return null;
    return new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-EG', {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).format(date);
}

export function KpiRow() {
    const { t, i18n } = useTranslation();
    const { isOwner } = usePermissions();
    const stats = useDashboardStats();
    const finance = useDashboardFinancialSummary();
    const previousMonth = useDashboardPreviousMonth();
    const refresh = useDashboardRefresh();
    const locale = i18n.language.toLowerCase().startsWith('ar') ? 'ar' : 'en';
    const updatedTime = [stats.dataUpdatedAt, finance.dataUpdatedAt]
        .filter((timestamp) => timestamp > 0)
        .map((timestamp) => new Date(timestamp))
        .sort((left, right) => right.getTime() - left.getTime())[0] ?? null;
    const updatedAt = formatUpdatedAt(updatedTime, locale);

    const financialCards = () => {
        if (!isOwner || isDashboardFinanceForbidden(finance.error)) return null;
        if (finance.isPending && !finance.data) {
            return (
                <>
                    {[0, 1, 2].map((index) => (
                        <div key={index} aria-hidden="true" className="dashboard-widget min-h-[116px] p-4">
                            <WidgetState state="loading" height={72} />
                        </div>
                    ))}
                </>
            );
        }
        if (finance.isError && !finance.data) {
            return (
                <div className="sm:col-span-2 lg:col-span-3">
                    <WidgetState state="error" height={100} onRetry={() => { void finance.refetch(); }} />
                </div>
            );
        }
        if (finance.data?.status !== 'valid') {
            return (
                <div className="sm:col-span-2 lg:col-span-3">
                    <WidgetState
                        state={finance.data ? 'error' : 'empty'}
                        height={72}
                        onRetry={() => { void finance.refetch(); }}
                    />
                </div>
            );
        }

        const previous = previousMonth.status === 'loaded' && previousMonth.data?.status === 'valid'
            ? previousMonth.data
            : null;
        const delta = (current: bigint, previousValue?: bigint) => {
            if (previousValue === undefined) return undefined;
            const change = current - previousValue;
            return `${change >= 0n ? '+' : ''}${formatEgpMoney(change, locale)}`;
        };
        const revenueDelta = delta(finance.data.revenue.total, previous?.revenue.total);
        const expensesDelta = delta(finance.data.expenses, previous?.expenses);
        const netProfitDelta = delta(finance.data.netProfit, previous?.netProfit);
        const previousMonthHint = t('dashboard.overview.kpis.vsPreviousMonth');

        return (
            <>
                <StatCard
                    label={t('dashboard.overview.kpis.revenue')}
                    value={formatEgpMoney(finance.data.revenue.total, locale)}
                    delta={revenueDelta}
                    hint={t('dashboard.overview.periods.month')}
                    description={revenueDelta ? previousMonthHint : undefined}
                />
                <StatCard
                    label={t('dashboard.overview.kpis.expenses')}
                    value={formatEgpMoney(finance.data.expenses, locale)}
                    delta={expensesDelta}
                    hint={t('dashboard.overview.periods.month')}
                    description={expensesDelta ? previousMonthHint : undefined}
                />
                <StatCard
                    label={t('dashboard.overview.kpis.netProfit')}
                    value={formatEgpMoney(finance.data.netProfit, locale)}
                    delta={netProfitDelta}
                    hint={t('dashboard.overview.periods.month')}
                    description={netProfitDelta ? previousMonthHint : undefined}
                />
            </>
        );
    };

    return (
        <WidgetCard title={t('dashboard.overview.kpis.title')}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                    {updatedAt && (
                        <p className="dashboard-widget-muted text-sm">
                            {t('dashboard.overview.updatedAt', { time: updatedAt })}
                        </p>
                    )}
                    <button
                        type="button"
                        className="dashboard-focus rounded-lg border border-[var(--dashboard-widget-border)] px-3 py-2 text-sm font-semibold"
                        onClick={() => { void refresh(); }}
                        disabled={stats.isFetching || finance.isFetching}
                    >
                        {t('dashboard.overview.refresh')}
                    </button>
                </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {stats.isPending && !stats.data && (
                    <>
                        <div aria-hidden="true" className="dashboard-widget min-h-[116px] p-4">
                            <WidgetState state="loading" height={72} />
                        </div>
                        <div aria-hidden="true" className="dashboard-widget min-h-[116px] p-4">
                            <WidgetState state="loading" height={72} />
                        </div>
                    </>
                )}
                {stats.isError && !stats.data && (
                    <div className="sm:col-span-2">
                        <WidgetState state="error" height={100} onRetry={() => { void stats.refetch(); }} />
                    </div>
                )}
                {stats.data && (
                    <>
                        <StatCard
                            label={t('dashboard.overview.kpis.activeMembers')}
                            value={formatNumber(stats.data.active_members, locale)}
                            hint={t('dashboard.overview.kpis.activeMembersHint')}
                        />
                        <StatCard
                            label={t('dashboard.overview.kpis.checkedInToday')}
                            value={formatNumber(stats.data.today_attendance, locale)}
                            hint={t('dashboard.overview.kpis.checkedInTodayHint')}
                        />
                    </>
                )}
                {financialCards()}
            </div>
        </WidgetCard>
    );
}
