import { EXPENSE_CATEGORIES, type ExpenseCategory } from '@/features/expenses/types';
import { isRealCalendarDate, isValidMonth } from '@/shared/utils/date';

export type ExpenseListParams = {
    category?: ExpenseCategory;
    from?: string;
    to?: string;
    page?: number;
};

export type ExpensePeriodType = 'month' | 'quarter' | 'half' | 'year';

export type ExpensePeriod = {
    type: ExpensePeriodType;
    year: number;
    value?: number;
};

function firstString(value: unknown) {
    if (Array.isArray(value)) return firstString(value[0]);
    if (typeof value === 'string') return value;
    if (typeof value === 'number') return String(value);
    return undefined;
}

export function normalizeExpenseListParams(raw: Record<string, unknown>): ExpenseListParams {
    const normalized: ExpenseListParams = {};
    const category = firstString(raw.category)?.trim();
    if (EXPENSE_CATEGORIES.includes(category as ExpenseCategory)) {
        normalized.category = category as ExpenseCategory;
    }
    const from = firstString(raw.from)?.trim();
    const to = firstString(raw.to)?.trim();
    if (isRealCalendarDate(from) && isRealCalendarDate(to) && from <= to) {
        normalized.from = from;
        normalized.to = to;
    }
    const pageValue = firstString(raw.page)?.trim();
    if (/^\d+$/.test(pageValue ?? '') && Number(pageValue) > 0 && Number.isSafeInteger(Number(pageValue))) {
        normalized.page = Number(pageValue);
    }
    if (!normalized.page) normalized.page = 1;
    if (normalized.page === 1) delete normalized.page;
    return normalized;
}

export function cleanMonth(raw: unknown) {
    return isValidMonth(firstString(raw)) ? firstString(raw) : undefined;
}

export function normalizeExpensePeriod(
    raw: Record<string, unknown>,
    now: Date = new Date(),
): ExpensePeriod {
    const cairoYear = Number(new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Cairo',
        year: 'numeric',
    }).format(now));
    const cairoMonth = Number(new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Cairo',
        month: '2-digit',
    }).format(now));
    const minYear = 2000;
    const maxYear = cairoYear + 1;
    const yearValue = Number(firstString(raw.year));
    const year = Number.isInteger(yearValue) && yearValue >= minYear && yearValue <= maxYear ? yearValue : cairoYear;
    const typeValue = firstString(raw.period);
    const type: ExpensePeriodType = typeValue === 'quarter' || typeValue === 'half' || typeValue === 'year'
        ? typeValue
        : typeValue === 'month'
            ? 'month'
            : 'month';

    if (type === 'year') return { type, year };
    const valueValue = Number(firstString(raw.value));
    if (type === 'month') {
        const value = Number.isInteger(valueValue) && valueValue >= 1 && valueValue <= 12
            ? valueValue
            : cairoMonth;
        return { type, year, value };
    }
    const maxValue = type === 'quarter' ? 4 : 2;
    const value = Number.isInteger(valueValue) && valueValue >= 1 && valueValue <= maxValue
        ? valueValue
        : Math.min(maxValue, Math.ceil(cairoMonth / (type === 'quarter' ? 3 : 6)));
    return { type, year, value };
}
