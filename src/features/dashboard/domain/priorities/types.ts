import type {
    DashboardReminder,
    DashboardRole,
    DashboardStatsResponse,
    Priority,
    PriorityRuleId,
    PrioritySeverity,
} from '@/features/dashboard/types';
import type { FinancialViewModel } from '@/features/dashboard/domain/financial';

export type PriorityRuleDataNeed =
    | 'segmentation'
    | 'attendance-trend'
    | 'financial-month'
    | 'reminders';

export type PriorityRuleContext = {
    role: DashboardRole;
    stats?: DashboardStatsResponse | null;
    financialMonth?: FinancialViewModel | null;
    reminders?: readonly DashboardReminder[] | null;
    now: Date;
};

export type PriorityCandidate = {
    priority: Priority;
    order: number;
    magnitude: number;
};

export type PriorityRule = {
    id: PriorityRuleId;
    order: number;
    severity: PrioritySeverity;
    roles: readonly DashboardRole[];
    dataNeeds: readonly PriorityRuleDataNeed[];
    evaluate: (context: PriorityRuleContext) => PriorityCandidate | null;
};

export type RankPrioritiesResult =
    | {
        status: 'priorities';
        priorities: Priority[];
        hasUnavailableChecks: boolean;
    }
    | {
        status: 'all-clear';
        priorities: [];
        hasUnavailableChecks: false;
    }
    | {
        status: 'brand-new-gym';
        priorities: [];
        hasUnavailableChecks: false;
        onboardingCtas: readonly ['create-plan', 'add-member'];
    }
    | {
        status: 'partial';
        priorities: [];
        hasUnavailableChecks: true;
    };
