export type DashboardRole = 'owner' | 'receptionist';

export type DashboardSegment = 'new' | 'inactive' | 'expiring' | 'expired';

export type DashboardSegmentation = Record<DashboardSegment, number>;

export type AttendanceTrendEntry = {
    date: string;
    total: number;
};

export type DashboardStatsResponse = {
    active_members: number;
    today_attendance: number;
    segmentation: DashboardSegmentation;
    attendance_trend: AttendanceTrendEntry[];
};

export type DashboardFinancialSummary = {
    subscription_revenue: string;
    store_revenue: string;
    total_revenue: string;
    total_expenses: string;
    net_profit: string;
};

export type DashboardReminder = {
    id: string | number;
    title: string;
    due_date: string;
    reminder_note: string | null;
    status: string;
};

export type PriorityRuleId =
    | 'expiring'
    | 'reminders-due'
    | 'expired'
    | 'net-loss'
    | 'inactive'
    | 'new-no-visit'
    | 'quieter';

export type PrioritySeverity = 'high' | 'medium' | 'low';
export type PriorityCtaKind = 'segment' | 'reminders' | 'expenses' | 'none';
export type PriorityParam = string | number;

export type Priority = {
    id: PriorityRuleId;
    severity: PrioritySeverity;
    titleKey: string;
    params: Record<string, PriorityParam>;
    cta: {
        kind: PriorityCtaKind;
        target: string | null;
    };
    source: 'stats' | 'financial-summary' | 'reminders';
};
