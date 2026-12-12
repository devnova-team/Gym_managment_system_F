import { describe, expect, it } from 'vitest';
import {
    addOneMonthCalendarDate,
    buildReminderDedupeKey,
    deriveAutoReminders,
} from '@/features/reminders/utils/autoReminders';

describe('addOneMonthCalendarDate', () => {
    it('adds one month to standard dates', () => {
        expect(addOneMonthCalendarDate('2026-10-16')).toBe('2026-11-16');
        expect(addOneMonthCalendarDate('2026-12-15')).toBe('2027-01-15');
    });

    it('clamps month-end dates to valid calendar days', () => {
        expect(addOneMonthCalendarDate('2026-01-31')).toBe('2026-02-28');
        expect(addOneMonthCalendarDate('2024-01-31')).toBe('2024-02-29');
    });

    it('returns null for invalid dates', () => {
        expect(addOneMonthCalendarDate('2026-02-30')).toBeNull();
        expect(addOneMonthCalendarDate('not-a-date')).toBeNull();
    });
});

describe('deriveAutoReminders', () => {
    it('derives rent, salaries, and due/overdue equipment reminders', () => {
        const result = deriveAutoReminders({
            rentExpenses: [
                {
                    id: 1,
                    gym_id: 1,
                    category: 'rent',
                    amount: '5000.00',
                    expense_date: '2026-10-16',
                    notes: 'October rent',
                    created_at: '2026-10-16T10:00:00Z',
                    updated_at: '2026-10-16T10:00:00Z',
                },
            ],
            salaryExpenses: [
                {
                    id: 2,
                    gym_id: 1,
                    category: 'salaries',
                    amount: '15000.00',
                    expense_date: '2026-10-30',
                    notes: 'October salaries',
                    created_at: '2026-10-30T10:00:00Z',
                    updated_at: '2026-10-30T10:00:00Z',
                },
            ],
            staffCount: 5,
            equipment: [
                {
                    id: 10,
                    name: 'Treadmill',
                    purchase_date: null,
                    last_maintenance_date: null,
                    next_maintenance_due: '2026-11-02',
                    maintenance_status: 'due_soon',
                },
                {
                    id: 11,
                    name: 'Rower',
                    purchase_date: null,
                    last_maintenance_date: '2026-10-01',
                    next_maintenance_due: '2026-12-01',
                    maintenance_status: 'ok',
                },
            ],
            existingReminders: [],
        });

        expect(result).toHaveLength(3);
        expect(result.map((r) => r.source)).toEqual(['rent', 'salaries', 'equipment']);
        expect(result[0].due_date).toBe('2026-11-16');
        expect(result[1].due_date).toBe('2026-11-30');
        expect(result[1].reminder_note).toContain('5 staff members');
        expect(result[2].title).toBe('Equipment Maintenance: Treadmill');
    });

    it('deduplicates against existing reminders case-insensitively', () => {
        const result = deriveAutoReminders({
            rentExpenses: [
                {
                    id: 1,
                    gym_id: 1,
                    category: 'rent',
                    amount: '5000.00',
                    expense_date: '2026-10-16',
                    notes: null,
                    created_at: '2026-10-16T10:00:00Z',
                    updated_at: '2026-10-16T10:00:00Z',
                },
            ],
            existingReminders: [
                {
                    id: 99,
                    title: 'rent payment due',
                    due_date: '2026-11-16',
                    reminder_note: null,
                    status: 'upcoming',
                },
            ],
        });

        expect(result).toHaveLength(0);
        expect(buildReminderDedupeKey(' Rent Payment Due ', '2026-11-16')).toBe('rent payment due::2026-11-16');
    });
});
