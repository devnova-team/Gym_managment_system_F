import { useTranslation } from 'react-i18next';

type WidgetStateProps = {
    state: 'loading' | 'error' | 'empty';
    height?: 56 | 72 | 100 | 120 | 160 | 180 | 220;
    onRetry?: () => void;
    emptyMessage?: string;
    label?: string;
};

const heights: Record<NonNullable<WidgetStateProps['height']>, string> = {
    56: 'min-h-14',
    72: 'min-h-[72px]',
    100: 'min-h-[100px]',
    120: 'min-h-[120px]',
    160: 'min-h-40',
    180: 'min-h-[180px]',
    220: 'min-h-[220px]',
};

export function WidgetState({
    state,
    height = 72,
    onRetry,
    emptyMessage,
    label,
}: WidgetStateProps) {
    const { t } = useTranslation();

    if (state === 'loading') {
        return (
            <div
                role="status"
                aria-label={label ?? t('dashboard.overview.states.loading')}
                className={`${heights[height]} flex flex-col justify-center gap-3`}
            >
                <span className="dashboard-skeleton block h-4 w-2/5" />
                <span className="dashboard-skeleton block h-7 w-3/5" />
                <span className="dashboard-skeleton block h-3 w-4/5" />
            </div>
        );
    }

    if (state === 'error') {
        return (
            <div className={`${heights[height]} flex flex-col items-start justify-center gap-2`}>
                <p role="alert" aria-live="assertive" className="text-sm">
                    {t('dashboard.overview.states.queryError')}
                </p>
                {onRetry && (
                    <button
                        type="button"
                        className="dashboard-focus rounded-lg border border-[var(--dashboard-widget-border)] px-3 py-2 text-sm font-semibold underline"
                        onClick={onRetry}
                    >
                        {t('dashboard.overview.states.retry')}
                    </button>
                )}
            </div>
        );
    }

    return (
        <p className={`${heights[height]} dashboard-widget-muted flex items-center text-sm`}>
            {emptyMessage ?? t('dashboard.overview.states.empty')}
        </p>
    );
}
