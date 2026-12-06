import { MAX_PRIORITIES } from '@/features/dashboard/domain/config';
import { PRIORITY_RULES } from '@/features/dashboard/domain/priorities/rules';
import type {
    PriorityCandidate,
    PriorityRuleContext,
    PriorityRuleDataNeed,
    RankPrioritiesResult,
} from '@/features/dashboard/domain/priorities/types';
import type { DashboardSegment, DashboardStatsResponse } from '@/features/dashboard/types';

const SEVERITY_RANK = { high: 3, medium: 2, low: 1 } as const;
const DASHBOARD_SEGMENTS: readonly DashboardSegment[] = ['new', 'inactive', 'expiring', 'expired'];

export function rankPriorityCandidates(candidates: readonly PriorityCandidate[]) {
    return [...candidates].sort((left, right) => (
        SEVERITY_RANK[right.priority.severity] - SEVERITY_RANK[left.priority.severity]
        || left.order - right.order
        || right.magnitude - left.magnitude
    ));
}

function hasStatsSegmentation(stats: DashboardStatsResponse | null | undefined) {
    if (
        stats === null
        || stats === undefined
        || typeof stats.segmentation !== 'object'
        || stats.segmentation === null
    ) {
        return false;
    }

    return DASHBOARD_SEGMENTS.every((segment) => {
        const count = stats.segmentation[segment];
        return typeof count === 'number' && Number.isFinite(count) && count >= 0;
    });
}

function hasDataNeed(context: PriorityRuleContext, need: PriorityRuleDataNeed) {
    switch (need) {
        case 'segmentation':
            return hasStatsSegmentation(context.stats);
        case 'attendance-trend':
            return Array.isArray(context.stats?.attendance_trend);
        case 'financial-month':
            return context.financialMonth?.status === 'valid';
        case 'reminders':
            return Array.isArray(context.reminders);
    }
}

function hasUnavailableChecks(context: PriorityRuleContext) {
    const statsMissing = !hasStatsSegmentation(context.stats)
        || !Array.isArray(context.stats?.attendance_trend);
    if (context.role === 'receptionist') return statsMissing;
    return statsMissing
        || context.financialMonth?.status !== 'valid'
        || !Array.isArray(context.reminders);
}

function isBrandNewGym(stats: DashboardStatsResponse | null | undefined) {
    if (
        !stats
        || !hasStatsSegmentation(stats)
        || !Array.isArray(stats.attendance_trend)
        || stats.attendance_trend.length !== 0
    ) {
        return false;
    }

    return stats.active_members === 0
        && stats.today_attendance === 0
        && DASHBOARD_SEGMENTS.every((segment) => stats.segmentation[segment] === 0);
}

function currentPriorities(context: PriorityRuleContext): PriorityCandidate[] {
    return PRIORITY_RULES
        .filter((rule) => rule.roles.includes(context.role))
        .filter((rule) => rule.dataNeeds.every((need) => hasDataNeed(context, need)))
        .map((rule) => rule.evaluate(context))
        .filter((candidate): candidate is PriorityCandidate => candidate !== null);
}

export function rankPriorities(context: PriorityRuleContext): RankPrioritiesResult {
    const unavailable = hasUnavailableChecks(context);
    if (isBrandNewGym(context.stats) && !unavailable) {
        return {
            status: 'brand-new-gym',
            priorities: [],
            hasUnavailableChecks: false,
            onboardingCtas: ['create-plan', 'add-member'],
        };
    }

    const priorities = rankPriorityCandidates(currentPriorities(context))
        .slice(0, MAX_PRIORITIES)
        .map(({ priority }) => priority);

    if (priorities.length > 0) {
        return { status: 'priorities', priorities, hasUnavailableChecks: unavailable };
    }
    if (unavailable) {
        return { status: 'partial', priorities: [], hasUnavailableChecks: true };
    }
    return { status: 'all-clear', priorities: [], hasUnavailableChecks: false };
}
