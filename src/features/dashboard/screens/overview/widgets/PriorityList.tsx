'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import type { DashboardSegment, Priority } from '@/features/dashboard/types';
import { dashboardSegmentUrl } from '@/features/dashboard/domain/urls';
import { useDashboardPriorities } from '@/features/dashboard/hooks/useDashboardPriorities';
import { useDashboardStats } from '@/features/dashboard/hooks/useDashboardStats';
import {
    isDashboardFinanceForbidden,
    useDashboardFinancialMonth,
} from '@/features/dashboard/hooks/useDashboardFinancial';
import { useDashboardDueReminders } from '@/features/dashboard/hooks/useDashboardDueReminders';
import { useDashboardSegmentIntentPrefetch } from '@/features/dashboard/hooks/useDashboardSegmentIntentPrefetch';
import { useDashboardSegmentPreview } from '@/features/dashboard/hooks/useDashboardSegmentPreview';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { WidgetCard } from '@/shared/components/ui/dashboard/WidgetCard';
import { WidgetState } from '@/shared/components/ui/dashboard/WidgetState';
import { validateWhatsAppUrl } from '@/features/dashboard/domain/urls';
import { decimalStringToMinorUnits, formatEgpMoney } from '@/shared/utils/money';

const prioritySegments: Partial<Record<Priority['id'], DashboardSegment>> = {
    expiring: 'expiring',
    expired: 'expired',
    inactive: 'inactive',
    'new-no-visit': 'new',
};

function getMemberText(member: unknown, key: 'name' | 'url'): string | null {
    if (typeof member !== 'object' || member === null) return null;
    const record = member as Record<string, unknown>;
    if (key === 'url') {
        return validateWhatsAppUrl(record.whatsapp_url);
    }

    const name = record.full_name ?? record.name;
    return typeof name === 'string' && name.trim() ? name : null;
}

function SegmentMemberPreview({ segment }: { segment: DashboardSegment }) {
    const { t } = useTranslation();
    const preview = useDashboardSegmentPreview(segment);
    const [expanded, setExpanded] = useState(false);

    if (preview.status !== 'loaded' || preview.members.length === 0) return null;

    return (
        <div className="mt-3 border-t border-[var(--dashboard-widget-border)] pt-3">
            <button
                type="button"
                className="dashboard-focus rounded-lg px-1 py-1 text-sm font-semibold underline"
                aria-expanded={expanded}
                onClick={() => setExpanded((current) => !current)}
            >
                {expanded ? t('dashboard.overview.priority.hideMembers') : t('dashboard.overview.priority.showMembers')}
            </button>
            {expanded && (
                <ul className="mt-2 space-y-2">
                    {preview.members.map((member, index) => {
                        const name = getMemberText(member, 'name');
                        const whatsappUrl = getMemberText(member, 'url');
                        const id = typeof member === 'object' && member !== null && 'id' in member
                            ? String(member.id)
                            : `${segment}-${index}`;

                        return (
                            <li key={id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                <span className="min-w-0 break-words">{name ?? t('dashboard.overview.priority.member')}</span>
                                {whatsappUrl && (
                                    <a
                                        className="dashboard-focus rounded-lg border border-[var(--dashboard-widget-border)] px-3 py-1 font-semibold underline"
                                        href={whatsappUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        {t('dashboard.overview.priority.whatsapp')}
                                    </a>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

function PriorityItem({ priority }: { priority: Priority }) {
    const { t, i18n } = useTranslation();
    const prefetch = useDashboardSegmentIntentPrefetch();
    const segment = prioritySegments[priority.id];
    const severity = t(`dashboard.overview.priority.severity.${priority.severity}`);
    const locale = i18n.language.toLowerCase().startsWith('ar') ? 'ar' : 'en';
    const params = Object.fromEntries(
        Object.entries(priority.params).map(([key, value]) => {
            if (priority.id === 'net-loss' && key === 'netProfit' && typeof value === 'string') {
                const negative = value.startsWith('-');
                const minorUnits = decimalStringToMinorUnits(negative ? value.slice(1) : value);
                return [
                    key,
                    minorUnits === null
                        ? t('dashboard.overview.kpis.unavailableMoney')
                        : formatEgpMoney(negative ? -minorUnits : minorUnits, locale),
                ];
            }
            if (typeof value === 'number') {
                return [key, new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
                    maximumFractionDigits: 1,
                }).format(value)];
            }
            return [key, value];
        }),
    );
    const title = t(priority.titleKey, params);
    const ctaLabel = t(`dashboard.overview.priority.actions.${priority.cta.kind}`);
    const target = priority.cta.kind === 'segment' && segment
        ? dashboardSegmentUrl(segment)
        : priority.cta.target;

    return (
        <li className="rounded-xl border border-[var(--dashboard-widget-border)] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <p className={`dashboard-severity dashboard-severity-${priority.severity} mb-2 inline-flex rounded-full px-2.5 py-1 text-xs font-bold`}>
                        {severity}
                    </p>
                    <p
                        className="line-clamp-2 break-words font-semibold"
                        title={priority.id === 'reminders-due' && typeof priority.params.firstTitle === 'string'
                            ? priority.params.firstTitle
                            : undefined}
                    >
                        {title}
                    </p>
                </div>
                {target && (
                    <Link
                        className="dashboard-focus shrink-0 rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white dark:bg-emerald-200 dark:text-slate-950"
                        href={target}
                        {...(priority.cta.kind === 'segment' ? prefetch : {})}
                    >
                        {ctaLabel}
                    </Link>
                )}
            </div>
            {segment && <SegmentMemberPreview segment={segment} />}
        </li>
    );
}

export function PriorityList() {
    const { t } = useTranslation();
    const { isOwner } = usePermissions();
    const stats = useDashboardStats();
    const financialMonth = useDashboardFinancialMonth();
    const reminders = useDashboardDueReminders();
    const result = useDashboardPriorities();
    const checksPending = isOwner
        && (financialMonth.isPending || reminders.isPending);
    const retryChecks = () => {
        const refetches: Promise<unknown>[] = [];
        if (stats.isError) refetches.push(stats.refetch());
        if (isOwner && financialMonth.isError && !isDashboardFinanceForbidden(financialMonth.error)) {
            refetches.push(financialMonth.refetch());
        }
        if (isOwner && reminders.isError) refetches.push(reminders.refetch());
        void Promise.all(refetches);
    };

    if (stats.isPending && !stats.data) {
        return (
            <WidgetCard title={t('dashboard.overview.priority.title')}>
                <WidgetState state="loading" height={120} />
            </WidgetCard>
        );
    }
    if (stats.isError && !stats.data) {
        return (
            <WidgetCard title={t('dashboard.overview.priority.title')}>
                <WidgetState state="error" height={100} onRetry={() => { void stats.refetch(); }} />
            </WidgetCard>
        );
    }
    if (checksPending && result.status === 'partial') {
        return (
            <WidgetCard title={t('dashboard.overview.priority.title')}>
                <WidgetState state="loading" height={120} />
            </WidgetCard>
        );
    }

    return (
        <WidgetCard title={t('dashboard.overview.priority.title')}>
            {result.status === 'priorities' && (
                <ul className="space-y-3">
                    {result.priorities.map((priority) => (
                        <PriorityItem key={priority.id} priority={priority} />
                    ))}
                </ul>
            )}
            {result.status === 'all-clear' && (
                <div className="rounded-xl border border-[var(--dashboard-widget-border)] p-4">
                    <p className="font-semibold">{t('dashboard.overview.priority.allClear')}</p>
                </div>
            )}
            {result.status === 'brand-new-gym' && (
                <div className="rounded-xl border border-[var(--dashboard-widget-border)] p-4">
                    <p className="font-semibold">{t('dashboard.overview.priority.brandNew')}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {result.onboardingCtas.map((action) => (
                            <Link
                                key={action}
                                className="dashboard-focus rounded-lg border border-[var(--dashboard-widget-border)] px-3 py-2 text-sm font-semibold underline"
                                href={action === 'create-plan' ? '/dashboard/plans' : '/dashboard/members'}
                            >
                                {t(`dashboard.overview.priority.onboarding.${action}`)}
                            </Link>
                        ))}
                    </div>
                </div>
            )}
            {result.status === 'partial' && !stats.data && (
                <WidgetState
                    state="empty"
                    emptyMessage={t('dashboard.overview.priority.unavailable')}
                />
            )}
            {result.status !== 'brand-new-gym' && result.hasUnavailableChecks && !checksPending && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="dashboard-widget-muted text-sm">
                        {t('dashboard.overview.priority.someChecksUnavailable')}
                    </p>
                    {(stats.isError || (isOwner && financialMonth.isError && !isDashboardFinanceForbidden(financialMonth.error)) || (isOwner && reminders.isError)) && (
                        <button
                            type="button"
                            className="dashboard-focus rounded-lg border border-[var(--dashboard-widget-border)] px-3 py-2 text-sm font-semibold underline"
                            onClick={retryChecks}
                        >
                            {t('dashboard.overview.states.retry')}
                        </button>
                    )}
                </div>
            )}
        </WidgetCard>
    );
}
