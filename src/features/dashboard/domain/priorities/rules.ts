import { buildAttendanceWindow } from '@/features/dashboard/domain/attendance';
import {
    ATTENDANCE_DROP_RATIO,
    PRIORITY_RULE_ORDER,
    PROFIT_WATCH_MIN_DAY,
} from '@/features/dashboard/domain/config';
import {
    DASHBOARD_EXPENSES_URL,
    DASHBOARD_REMINDERS_URL,
    dashboardSegmentUrl,
} from '@/features/dashboard/domain/urls';
import { cairoDateParts, isRealCalendarDate, todayInCairo } from '@/shared/utils/date';
import { minorUnitsToDecimal } from '@/shared/utils/money';
import type { DashboardReminder, DashboardSegment, Priority, PriorityRuleId } from '@/features/dashboard/types';
import type {
    PriorityCandidate,
    PriorityRule,
    PriorityRuleContext,
} from '@/features/dashboard/domain/priorities/types';

type SegmentRuleId = Extract<PriorityRuleId, 'expiring' | 'expired' | 'inactive' | 'new-no-visit'>;

const SEGMENT_RULES: Record<SegmentRuleId, {
    segment: DashboardSegment;
    titleKey: string;
    severity: 'high' | 'medium';
}> = {
    expiring: { segment: 'expiring', titleKey: 'dashboard.priorities.expiring', severity: 'high' },
    expired: { segment: 'expired', titleKey: 'dashboard.priorities.expired', severity: 'high' },
    inactive: { segment: 'inactive', titleKey: 'dashboard.priorities.inactive', severity: 'medium' },
    'new-no-visit': { segment: 'new', titleKey: 'dashboard.priorities.newNoVisit', severity: 'medium' },
};

function makeCandidate(
    id: PriorityRuleId,
    severity: Priority['severity'],
    titleKey: string,
    params: Priority['params'],
    kind: Priority['cta']['kind'],
    target: string | null,
    source: Priority['source'],
    magnitude: number,
): PriorityCandidate {
    return {
        priority: {
            id,
            severity,
            titleKey,
            params,
            cta: { kind, target },
            source,
        },
        order: PRIORITY_RULE_ORDER[id],
        magnitude,
    };
}

function evaluateSegmentRule(id: SegmentRuleId, context: PriorityRuleContext) {
    const definition = SEGMENT_RULES[id];
    const count = context.stats?.segmentation[definition.segment] ?? 0;
    if (count <= 0) return null;

    return makeCandidate(
        id,
        definition.severity,
        definition.titleKey,
        { count },
        'segment',
        dashboardSegmentUrl(definition.segment),
        'stats',
        count,
    );
}

export function evaluateExpiringRule(context: PriorityRuleContext) {
    return evaluateSegmentRule('expiring', context);
}

export function evaluateExpiredRule(context: PriorityRuleContext) {
    return evaluateSegmentRule('expired', context);
}

export function evaluateInactiveRule(context: PriorityRuleContext) {
    return evaluateSegmentRule('inactive', context);
}

export function evaluateNewNoVisitRule(context: PriorityRuleContext) {
    return evaluateSegmentRule('new-no-visit', context);
}

export type DueReminderSummary = {
    overdueCount: number;
    dueTodayCount: number;
    total: number;
    firstTitle: string | null;
};

export function summarizeDueReminders(
    reminders: readonly DashboardReminder[],
    now: Date = new Date(),
): DueReminderSummary {
    const today = todayInCairo(now);
    const due = reminders
        .map((reminder, index) => ({ reminder, index }))
        .filter(({ reminder }) => (
            isRealCalendarDate(reminder.due_date)
            && reminder.due_date <= today
        ))
        .sort((left, right) => (
            left.reminder.due_date.localeCompare(right.reminder.due_date)
            || left.index - right.index
        ));
    const overdueCount = due.filter(({ reminder }) => reminder.due_date < today).length;
    const dueTodayCount = due.length - overdueCount;
    const firstTitle = due.find(({ reminder }) => reminder.title.trim() !== '')?.reminder.title ?? null;

    return { overdueCount, dueTodayCount, total: due.length, firstTitle };
}

export function evaluateRemindersDueRule(context: PriorityRuleContext) {
    if (!Array.isArray(context.reminders)) return null;
    const summary = summarizeDueReminders(context.reminders, context.now);
    if (summary.total === 0) return null;

    return makeCandidate(
        'reminders-due',
        'high',
        'dashboard.priorities.remindersDue',
        {
            overdueCount: summary.overdueCount,
            dueTodayCount: summary.dueTodayCount,
            additionalCount: Math.max(summary.total - 1, 0),
            firstTitle: summary.firstTitle ?? '',
        },
        'reminders',
        DASHBOARD_REMINDERS_URL,
        'reminders',
        summary.total,
    );
}

export function evaluateNetLossRule(context: PriorityRuleContext) {
    const financialMonth = context.financialMonth;
    if (
        financialMonth?.status !== 'valid'
        || financialMonth.netProfitSign !== 'negative'
        || cairoDateParts(context.now).day < PROFIT_WATCH_MIN_DAY
    ) {
        return null;
    }

    return makeCandidate(
        'net-loss',
        'medium',
        'dashboard.priorities.netLoss',
        { netProfit: minorUnitsToDecimal(financialMonth.netProfit) },
        'expenses',
        DASHBOARD_EXPENSES_URL,
        'financial-summary',
        0,
    );
}

export function evaluateQuieterRule(context: PriorityRuleContext) {
    const trend = context.stats?.attendance_trend;
    if (!Array.isArray(trend)) return null;
    const attendance = buildAttendanceWindow(trend, context.now);
    const comparison = attendance.completedDayAverage;
    if (
        comparison.status !== 'ready'
        || comparison.yesterday >= ATTENDANCE_DROP_RATIO * comparison.average
    ) {
        return null;
    }

    return makeCandidate(
        'quieter',
        'low',
        'dashboard.priorities.quieter',
        {
            yesterday: comparison.yesterday,
            average: comparison.average,
        },
        'none',
        null,
        'stats',
        comparison.average - comparison.yesterday,
    );
}

const bothRoles = ['owner', 'receptionist'] as const;
const ownerOnly = ['owner'] as const;

function segmentRule(id: SegmentRuleId, evaluate: PriorityRule['evaluate']): PriorityRule {
    return {
        id,
        order: PRIORITY_RULE_ORDER[id],
        severity: SEGMENT_RULES[id].severity,
        roles: bothRoles,
        dataNeeds: ['segmentation'],
        evaluate,
    };
}

export const PRIORITY_RULES: readonly PriorityRule[] = [
    segmentRule('expiring', evaluateExpiringRule),
    {
        id: 'reminders-due',
        order: PRIORITY_RULE_ORDER['reminders-due'],
        severity: 'high',
        roles: ownerOnly,
        dataNeeds: ['reminders'],
        evaluate: evaluateRemindersDueRule,
    },
    segmentRule('expired', evaluateExpiredRule),
    {
        id: 'net-loss',
        order: PRIORITY_RULE_ORDER['net-loss'],
        severity: 'medium',
        roles: ownerOnly,
        dataNeeds: ['financial-month'],
        evaluate: evaluateNetLossRule,
    },
    segmentRule('inactive', evaluateInactiveRule),
    segmentRule('new-no-visit', evaluateNewNoVisitRule),
    {
        id: 'quieter',
        order: PRIORITY_RULE_ORDER.quieter,
        severity: 'low',
        roles: bothRoles,
        dataNeeds: ['attendance-trend'],
        evaluate: evaluateQuieterRule,
    },
];
