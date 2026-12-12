import type { ReminderApiItem } from '@/features/reminders/api/remindersQueries';
import type { Expense } from '@/features/expenses/types';
import { isRealCalendarDate } from '@/shared/utils/date';

export type AutoReminderSource = 'rent' | 'salaries' | 'equipment';

export interface EquipmentItem {
    id: string | number;
    name: string;
    purchase_date: string | null;
    last_maintenance_date: string | null;
    next_maintenance_due: string | null;
    maintenance_status: 'overdue' | 'due_soon' | 'ok' | null;
}

export interface AutoReminderCandidate {
    dedupeKey: string;
    source: AutoReminderSource;
    title: string;
    due_date: string;
    reminder_note: string;
}

export function buildReminderDedupeKey(title: string, dueDate: string): string {
    return `${title.trim().toLowerCase()}::${dueDate.trim()}`;
}

/**
 * Adds 1 calendar month to a YYYY-MM-DD date string, clamping to the last
 * valid day of the target month (e.g. 2026-01-31 -> 2026-02-28).
 */
export function addOneMonthCalendarDate(dateStr: string): string | null {
    if (!isRealCalendarDate(dateStr)) return null;
    const [yearStr, monthStr, dayStr] = dateStr.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr); // 1-12
    const day = Number(dayStr);

    const targetMonth = month === 12 ? 1 : month + 1;
    const targetYear = month === 12 ? year + 1 : year;
    const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
    const clampedDay = Math.min(day, daysInTargetMonth);

    return `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

function getLatestExpense(expenses: readonly Expense[]): Expense | null {
    if (!expenses.length) return null;
    return expenses.reduce((latest, current) => {
        if (current.expense_date > latest.expense_date) return current;
        if (current.expense_date === latest.expense_date && Number(current.id) > Number(latest.id)) {
            return current;
        }
        return latest;
    });
}

export interface DeriveAutoRemindersInput {
    rentExpenses?: readonly Expense[];
    salaryExpenses?: readonly Expense[];
    equipment?: readonly EquipmentItem[];
    staffCount?: number;
    existingReminders?: readonly ReminderApiItem[];
}

export function deriveAutoReminders({
    rentExpenses = [],
    salaryExpenses = [],
    equipment = [],
    staffCount,
    existingReminders = [],
}: DeriveAutoRemindersInput): AutoReminderCandidate[] {
    const existingKeys = new Set(
        existingReminders.map((item) => buildReminderDedupeKey(item.title, item.due_date)),
    );
    const candidates: AutoReminderCandidate[] = [];
    const seenCandidateKeys = new Set<string>();

    const pushIfNew = (candidate: Omit<AutoReminderCandidate, 'dedupeKey'>) => {
        const dedupeKey = buildReminderDedupeKey(candidate.title, candidate.due_date);
        if (existingKeys.has(dedupeKey) || seenCandidateKeys.has(dedupeKey)) return;
        seenCandidateKeys.add(dedupeKey);
        candidates.push({ ...candidate, dedupeKey });
    };

    const latestRent = getLatestExpense(rentExpenses);
    if (latestRent) {
        const nextRentDue = addOneMonthCalendarDate(latestRent.expense_date);
        if (nextRentDue) {
            pushIfNew({
                source: 'rent',
                title: 'Rent Payment Due',
                due_date: nextRentDue,
                reminder_note: `Auto-generated from rent expense (${latestRent.amount} on ${latestRent.expense_date}).`,
            });
        }
    }

    const latestSalary = getLatestExpense(salaryExpenses);
    if (latestSalary) {
        const nextSalaryDue = addOneMonthCalendarDate(latestSalary.expense_date);
        if (nextSalaryDue) {
            const staffSuffix = typeof staffCount === 'number' && staffCount > 0
                ? ` for ${staffCount} staff members`
                : '';
            pushIfNew({
                source: 'salaries',
                title: 'Staff Salaries Due',
                due_date: nextSalaryDue,
                reminder_note: `Auto-generated from salaries expense (${latestSalary.amount} on ${latestSalary.expense_date})${staffSuffix}.`,
            });
        }
    }

    for (const item of equipment) {
        if (!item.next_maintenance_due || !isRealCalendarDate(item.next_maintenance_due)) continue;
        if (item.maintenance_status !== 'overdue' && item.maintenance_status !== 'due_soon') continue;

        const statusLabel = item.maintenance_status === 'overdue' ? 'Overdue' : 'Due soon';
        pushIfNew({
            source: 'equipment',
            title: `Equipment Maintenance: ${item.name}`,
            due_date: item.next_maintenance_due,
            reminder_note: `${statusLabel} maintenance scheduled for ${item.name}.`,
        });
    }

    return candidates;
}
