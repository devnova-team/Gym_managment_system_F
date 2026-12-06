'use client';

import { useTranslation } from 'react-i18next';
import { useDashboardFinancialHistory } from '@/features/dashboard/hooks/useDashboardFinancialHistory';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { formatEgpMoney } from '@/shared/utils/money';
import { WidgetCard } from '@/shared/components/ui/dashboard/WidgetCard';

function formatMonth(month: string, language: string) {
    return new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-EG', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(`${month}-01T12:00:00Z`));
}

export function MonthlyFinancialSummary() {
    const { t, i18n } = useTranslation();
    const { isOwner } = usePermissions();
    const history = useDashboardFinancialHistory();

    if (
        !isOwner
        || history.some(({ status }) => status === 'forbidden')
        || history.filter(({ status }) => status === 'loaded').length < 2
    ) return null;

    const locale = i18n.language.toLowerCase().startsWith('ar') ? 'ar' : 'en';

    return (
        <WidgetCard title={t('dashboard.overview.monthly.title')} className="min-h-[440px]">
            <ol className="divide-y divide-[var(--dashboard-widget-border)]">
                {history.map(({ month, status, data }) => {
                    const isValid = status === 'loaded' && data?.status === 'valid';
                    return (
                        <li key={month} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_2fr] sm:items-start">
                            <h3 className="font-semibold">{formatMonth(month, locale)}</h3>
                            {isValid ? (
                                <dl className="grid grid-cols-2 gap-3 text-sm">
                                    <div>
                                        <dt className="dashboard-widget-muted">{t('dashboard.overview.kpis.revenue')}</dt>
                                        <dd className="mt-1 font-semibold tabular-nums">
                                            {formatEgpMoney(data.revenue.total, locale)}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="dashboard-widget-muted">{t('dashboard.overview.kpis.expenses')}</dt>
                                        <dd className="mt-1 font-semibold tabular-nums">
                                            {formatEgpMoney(data.expenses, locale)}
                                        </dd>
                                    </div>
                                </dl>
                            ) : (
                                <p className="dashboard-widget-muted text-sm">
                                    {status === 'not-loaded'
                                        ? t('dashboard.overview.monthly.notLoaded')
                                        : t('dashboard.overview.monthly.unavailable')}
                                </p>
                            )}
                        </li>
                    );
                })}
            </ol>
        </WidgetCard>
    );
}
