import {
    firstDayOfMonth,
    currentMonthInCairo,
    isRealCalendarDate,
    lastDayOfMonth,
    todayInCairo,
} from '@/shared/utils/date';

export type FinancialPeriod = 'today' | 'week' | 'month';

export type FinancialDateRange = {
    from: string;
    to: string;
};

const CAIRO_WEEK_START_UTC_DAY = 6;

function shiftDate(date: string, dayOffset: number) {
    const value = new Date(`${date}T12:00:00Z`);
    value.setUTCDate(value.getUTCDate() + dayOffset);
    return value.toISOString().slice(0, 10);
}

export function normalizeFinancialDateRange(range: FinancialDateRange): FinancialDateRange {
    if (
        !isRealCalendarDate(range.from)
        || !isRealCalendarDate(range.to)
        || range.from > range.to
    ) {
        throw new RangeError('Financial date range must contain real dates with from <= to.');
    }
    return { from: range.from, to: range.to };
}

export function getFinancialPeriodRange(
    period: FinancialPeriod,
    now: Date = new Date(),
): FinancialDateRange {
    const today = todayInCairo(now);

    if (period === 'today') return normalizeFinancialDateRange({ from: today, to: today });

    if (period === 'week') {
        const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
        const daysSinceSaturday = (weekday - CAIRO_WEEK_START_UTC_DAY + 7) % 7;
        return normalizeFinancialDateRange({
            from: shiftDate(today, -daysSinceSaturday),
            to: today,
        });
    }

    const month = today.slice(0, 7);
    return normalizeFinancialDateRange({
        from: firstDayOfMonth(month),
        to: lastDayOfMonth(month),
    });
}

export function getCalendarMonthOffset(now: Date, offset: number) {
    const [yearText, monthText] = currentMonthInCairo(now).split('-');
    const date = new Date(Date.UTC(Number(yearText), Number(monthText) - 1 + offset, 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
