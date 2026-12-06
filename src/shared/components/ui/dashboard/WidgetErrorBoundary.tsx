'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

type BoundaryClassProps = {
    children: ReactNode;
    errorLabel: string;
    retryLabel: string;
    onRetry?: () => void;
};

type BoundaryClassState = {
    hasError: boolean;
};

class Boundary extends Component<BoundaryClassProps, BoundaryClassState> {
    state: BoundaryClassState = { hasError: false };

    static getDerivedStateFromError(): BoundaryClassState {
        return { hasError: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('Dashboard widget failed to render.', error, info.componentStack);
    }

    render() {
        if (!this.state.hasError) return this.props.children;

        return (
            <section className="dashboard-widget min-h-24 p-4" role="alert" aria-live="assertive">
                <p>{this.props.errorLabel}</p>
                <button
                    type="button"
                    className="dashboard-focus mt-3 rounded-lg border border-[var(--dashboard-widget-border)] px-3 py-2 text-sm font-semibold underline"
                    onClick={() => {
                        this.props.onRetry?.();
                        this.setState({ hasError: false });
                    }}
                >
                    {this.props.retryLabel}
                </button>
            </section>
        );
    }
}

export function WidgetErrorBoundary({
    children,
    onRetry,
}: {
    children: ReactNode;
    onRetry?: () => void;
}) {
    const { t } = useTranslation();
    return (
        <Boundary
            errorLabel={t('dashboard.overview.states.renderError')}
            retryLabel={t('dashboard.overview.states.retry')}
            onRetry={onRetry}
        >
            {children}
        </Boundary>
    );
}
