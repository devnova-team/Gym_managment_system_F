import { describe, expect, it } from 'vitest';
import { buildFinancialViewModel } from '@/features/dashboard/domain/financial';
import { rankPriorities, rankPriorityCandidates } from '@/features/dashboard/domain/priorities/rankPriorities';
import { summarizeDueReminders } from '@/features/dashboard/domain/priorities/rules';
import { todayInCairo } from '@/shared/utils/date';
import type {
    DashboardFinancialSummary,
    DashboardReminder,
    DashboardStatsResponse,
    Priority,
    PrioritySeverity,
} from '@/features/dashboard/types';
import type { PriorityCandidate } from '@/features/dashboard/domain/priorities/types';

const NOW = new Date('2026-06-10T12:00:00Z');

const stats = (
    overrides: Partial<DashboardStatsResponse> = {},
): DashboardStatsResponse => ({
    active_members: 20,
    today_attendance: 3,
    segmentation: { new: 0, inactive: 0, expiring: 0, expired: 0 },
    attendance_trend: [],
    ...overrides,
});

const financialSummary: DashboardFinancialSummary = {
    subscription_revenue: '100.00',
    store_revenue: '20.00',
    total_revenue: '120.00',
    total_expenses: '150.00',
    net_profit: '-30.00',
};

const positiveFinancialSummary = { ...financialSummary, net_profit: '30.00' };
const reminders: DashboardReminder[] = [];

function ownerContext(overrides: {
    stats?: DashboardStatsResponse | null;
    financialMonth?: ReturnType<typeof buildFinancialViewModel> | null;
    reminders?: readonly DashboardReminder[] | null;
    now?: Date;
} = {}) {
    return {
        role: 'owner' as const,
        stats: stats(),
        financialMonth: buildFinancialViewModel(positiveFinancialSummary),
        reminders,
        now: NOW,
        ...overrides,
    };
}

function trendFor(today: Date, totals: readonly number[]) {
    const cairoToday = todayInCairo(today);
    const date = new Date(`${cairoToday}T12:00:00Z`);
    return totals.map((total, index) => {
        const offset = index - totals.length;
        const pointDate = new Date(date);
        pointDate.setUTCDate(pointDate.getUTCDate() + offset);
        return {
            date: pointDate.toISOString().slice(0, 10),
            total,
        };
    });
}

function priorityCandidate(
    id: Priority['id'],
    severity: PrioritySeverity,
    order: number,
    magnitude: number,
): PriorityCandidate {
    return {
        priority: {
            id,
            severity,
            titleKey: `dashboard.priorities.${id}`,
            params: {},
            cta: { kind: 'none', target: null },
            source: 'stats',
        },
        order,
        magnitude,
    };
}

describe('priority rule triggers and boundaries', () => {
    it.each([
        ['expiring', { expiring: 1 }, 'expiring'],
        ['expired', { expired: 1 }, 'expired'],
        ['inactive', { inactive: 1 }, 'inactive'],
        ['new-no-visit', { new: 1 }, 'new-no-visit'],
    ] as const)('triggers %s for a positive segment count', (_name, changed, expected) => {
        const base = stats();
        const result = rankPriorities(ownerContext({
            stats: stats({ segmentation: { ...base.segmentation, ...changed } }),
        }));
        expect(result.status).toBe('priorities');
        if (result.status === 'priorities') {
            const priority = result.priorities.find(({ id }) => id === expected);
            expect(priority?.cta).toMatchObject({
                kind: 'segment',
                target: `/dashboard/communication?segment=${expected === 'new-no-visit' ? 'new' : expected}`,
            });
        }
    });

    it('does not trigger segment priorities at zero', () => {
        const result = rankPriorities(ownerContext());
        expect(result.status).toBe('all-clear');
    });

    it('treats incomplete segmentation as unavailable instead of brand-new or all-clear', () => {
        const incompleteStats = {
            active_members: 0,
            today_attendance: 0,
            segmentation: { new: 0 },
            attendance_trend: [],
        } as DashboardStatsResponse;

        expect(rankPriorities(ownerContext({ stats: incompleteStats }))).toMatchObject({
            status: 'partial',
            hasUnavailableChecks: true,
        });
    });

    it('triggers reminders for overdue and due-today items, but ignores future reminders', () => {
        const result = rankPriorities(ownerContext({
            reminders: [
                { id: 1, title: 'Tomorrow', due_date: '2026-06-11', reminder_note: null, status: 'upcoming' },
                { id: 2, title: 'Today', due_date: '2026-06-10', reminder_note: null, status: 'due' },
                { id: 3, title: 'Late', due_date: '2026-06-09', reminder_note: null, status: 'overdue' },
            ],
        }));
        expect(result.status).toBe('priorities');
        if (result.status === 'priorities') {
            expect(result.priorities[0]).toMatchObject({
                id: 'reminders-due',
                params: { overdueCount: 1, dueTodayCount: 1, additionalCount: 1, firstTitle: 'Late' },
                cta: { kind: 'reminders', target: '/dashboard/reminders' },
            });
        }
    });

    it.each([
        ['before watch day', 9, 'all-clear'],
        ['at watch day', 10, 'priorities'],
    ] as const)('applies net-loss threshold %s', (_label, day, status) => {
        const result = rankPriorities(ownerContext({
            financialMonth: buildFinancialViewModel(financialSummary),
            now: new Date(`2026-06-${String(day).padStart(2, '0')}T12:00:00Z`),
        }));
        expect(result.status).toBe(status);
        if (status === 'priorities' && result.status === 'priorities') {
            expect(result.priorities.find(({ id }) => id === 'net-loss')?.cta).toEqual({
                kind: 'expenses',
                target: '/dashboard/expenses',
            });
        }
    });

    it.each([
        ['strictly below the ratio', [11, 11, 11, 10, 10, 6], true],
        ['exactly at the ratio', [11, 11, 11, 10, 10, 7], false],
    ] as const)('evaluates quieter when yesterday is %s', (_label, totals, expected) => {
        const result = rankPriorities(ownerContext({
            stats: stats({ attendance_trend: trendFor(NOW, totals) }),
        }));
        const quieter = result.status === 'priorities'
            && result.priorities.some(({ id }) => id === 'quieter');
        expect(quieter).toBe(expected);
        if (expected && result.status === 'priorities') {
            expect(result.priorities.find(({ id }) => id === 'quieter')?.cta).toEqual({
                kind: 'none',
                target: null,
            });
        }
    });
});

describe('reminder summary', () => {
    it('counts by Cairo date and selects the earliest due title', () => {
        expect(summarizeDueReminders([
            { id: 1, title: 'Today', due_date: '2026-06-10', reminder_note: null, status: 'due' },
            { id: 2, title: 'Older', due_date: '2026-06-08', reminder_note: null, status: 'overdue' },
            { id: 3, title: 'Later', due_date: '2026-06-12', reminder_note: null, status: 'upcoming' },
        ], NOW)).toEqual({
            overdueCount: 1,
            dueTodayCount: 1,
            total: 2,
            firstTitle: 'Older',
        });
    });
});

describe('priority ranking and result states', () => {
    it('orders by severity, rule order, then magnitude', () => {
        const candidates = [
            priorityCandidate('quieter', 'low', 1, 50),
            priorityCandidate('inactive', 'medium', 4, 1),
            priorityCandidate('expired', 'high', 3, 1),
            priorityCandidate('expiring', 'high', 1, 1),
            priorityCandidate('new-no-visit', 'medium', 4, 9),
        ];
        expect(rankPriorityCandidates(candidates).map(({ priority }) => priority.id)).toEqual([
            'expiring',
            'expired',
            'new-no-visit',
            'inactive',
            'quieter',
        ]);
    });

    it('caps the output at five and keeps rule order', () => {
        const result = rankPriorities(ownerContext({
            stats: stats({
                segmentation: { new: 1, inactive: 1, expiring: 1, expired: 1 },
                attendance_trend: trendFor(NOW, [11, 11, 11, 10, 10, 1]),
            }),
            financialMonth: buildFinancialViewModel(financialSummary),
            reminders: [{
                id: 1,
                title: 'Due',
                due_date: '2026-06-10',
                reminder_note: null,
                status: 'due',
            }],
        }));

        expect(result.status).toBe('priorities');
        if (result.status === 'priorities') {
            expect(result.priorities).toHaveLength(5);
            expect(result.priorities.map(({ id }) => id)).toEqual([
                'expiring',
                'reminders-due',
                'expired',
                'net-loss',
                'inactive',
            ]);
        }
    });

    it('does not give receptionist financial or reminder priorities', () => {
        const result = rankPriorities({
            role: 'receptionist',
            stats: stats({
                segmentation: { new: 0, inactive: 0, expiring: 0, expired: 0 },
            }),
            financialMonth: buildFinancialViewModel(financialSummary),
            reminders: [{
                id: 1,
                title: 'Due',
                due_date: '2026-06-10',
                reminder_note: null,
                status: 'due',
            }],
            now: NOW,
        });

        expect(result.status).toBe('all-clear');
    });

    it('skips unavailable sources while retaining unaffected priorities', () => {
        const result = rankPriorities(ownerContext({
            stats: stats({ segmentation: { new: 0, inactive: 0, expiring: 1, expired: 0 } }),
            financialMonth: { status: 'invalid', field: 'net_profit' },
            reminders: undefined,
        }));
        expect(result).toMatchObject({
            status: 'priorities',
            hasUnavailableChecks: true,
        });
        if (result.status === 'priorities') {
            expect(result.priorities.map(({ id }) => id)).toEqual(['expiring']);
        }
    });

    it('reports partial rather than all-clear when required sources are unavailable', () => {
        expect(rankPriorities(ownerContext({
            financialMonth: null,
            reminders: [],
        })).status).toBe('partial');
    });

    it('distinguishes all-clear from a brand-new gym', () => {
        const healthy = rankPriorities(ownerContext({
            stats: stats({ attendance_trend: trendFor(NOW, [0, 0, 0, 0, 0, 0]) }),
        }));
        const brandNew = rankPriorities(ownerContext({
            stats: stats({
                active_members: 0,
                today_attendance: 0,
                segmentation: { new: 0, inactive: 0, expiring: 0, expired: 0 },
                attendance_trend: [],
            }),
        }));

        expect(healthy.status).toBe('all-clear');
        expect(brandNew).toMatchObject({
            status: 'brand-new-gym',
            onboardingCtas: ['create-plan', 'add-member'],
        });
    });
});
