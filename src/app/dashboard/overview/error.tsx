'use client';

import { useTranslation } from 'react-i18next';

export default function DashboardOverviewError({
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    const { t } = useTranslation();

    return (
        <section
            role="alert"
            aria-live="assertive"
            className="dashboard-widget mx-auto my-8 max-w-2xl p-6"
        >
            <h1 className="text-xl font-bold">{t('dashboard.overview.states.routeErrorTitle')}</h1>
            <p className="dashboard-widget-muted mt-2">{t('dashboard.overview.states.routeError')}</p>
            <button
                type="button"
                className="dashboard-focus mt-4 rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white dark:bg-emerald-200 dark:text-slate-950"
                onClick={reset}
            >
                {t('dashboard.overview.states.retry')}
            </button>
        </section>
    );
}
