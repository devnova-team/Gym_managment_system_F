import {
    cairoDateParts,
    daysInMonth,
    firstDayOfMonth,
    isRealCalendarDate,
    lastDayOfMonth,
} from '@/shared/utils/date';
import type {
    FinancialDateRange,
    ReportPeriodPreset,
    ResolvedReportPeriod,
} from '@/features/reports/types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function formatMonth(year: number, month: number): string {
    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

function toUtcNoonMs(date: string): number {
    return new Date(`${date}T12:00:00Z`).getTime();
}

export function shiftCalendarDate(date: string, dayOffset: number): string {
    const value = new Date(toUtcNoonMs(date));
    value.setUTCDate(value.getUTCDate() + dayOffset);
    return value.toISOString().slice(0, 10);
}

export function inclusiveDayCount(range: FinancialDateRange): number {
    const diff = Math.round((toUtcNoonMs(range.to) - toUtcNoonMs(range.from)) / MS_PER_DAY);
    return diff + 1;
}

export function isValidFinancialRange(range: Partial<FinancialDateRange> | null | undefined): range is FinancialDateRange {
    return Boolean(
        range
        && isRealCalendarDate(range.from)
        && isRealCalendarDate(range.to)
        && range.from <= range.to,
    );
}

export function getPreviousCustomRange(range: FinancialDateRange): FinancialDateRange {
    if (!isValidFinancialRange(range)) {
        throw new RangeError('Custom range must contain valid calendar dates with from <= to.');
    }
    const days = inclusiveDayCount(range);
    const prevTo = shiftCalendarDate(range.from, -1);
    const prevFrom = shiftCalendarDate(prevTo, -(days - 1));
    return { from: prevFrom, to: prevTo };
}

export function resolveReportPeriod(
    preset: ReportPeriodPreset,
    customRange?: Partial<FinancialDateRange> | null,
    now: Date = new Date(),
): ResolvedReportPeriod {
    const { year, month } = cairoDateParts(now);

    if (preset === 'monthly') {
        const currentMonth = formatMonth(year, month);
        const prevYear = month === 1 ? year - 1 : year;
        const prevMonthNum = month === 1 ? 12 : month - 1;
        const prevMonth = formatMonth(prevYear, prevMonthNum);

        return {
            preset,
            range: {
                from: firstDayOfMonth(currentMonth),
                to: lastDayOfMonth(currentMonth),
            },
            previousRange: {
                from: firstDayOfMonth(prevMonth),
                to: lastDayOfMonth(prevMonth),
            },
            label: currentMonth,
            previousLabel: prevMonth,
        };
    }

    if (preset === 'quarterly') {
        const currentQuarter = Math.ceil(month / 3);
        const startMonth = (currentQuarter - 1) * 3 + 1;
        const endMonth = startMonth + 2;

        const prevQuarter = currentQuarter === 1 ? 4 : currentQuarter - 1;
        const prevYear = currentQuarter === 1 ? year - 1 : year;
        const prevStartMonth = (prevQuarter - 1) * 3 + 1;
        const prevEndMonth = prevStartMonth + 2;

        return {
            preset,
            range: {
                from: `${year}-${String(startMonth).padStart(2, '0')}-01`,
                to: `${year}-${String(endMonth).padStart(2, '0')}-${String(daysInMonth(year, endMonth)).padStart(2, '0')}`,
            },
            previousRange: {
                from: `${prevYear}-${String(prevStartMonth).padStart(2, '0')}-01`,
                to: `${prevYear}-${String(prevEndMonth).padStart(2, '0')}-${String(daysInMonth(prevYear, prevEndMonth)).padStart(2, '0')}`,
            },
            label: `Q${currentQuarter} ${year}`,
            previousLabel: `Q${prevQuarter} ${prevYear}`,
        };
    }

    if (preset === 'halfYearly') {
        const currentHalf = month <= 6 ? 1 : 2;
        const startMonth = currentHalf === 1 ? 1 : 7;
        const endMonth = currentHalf === 1 ? 6 : 12;

        const prevHalf = currentHalf === 1 ? 2 : 1;
        const prevYear = currentHalf === 1 ? year - 1 : year;
        const prevStartMonth = prevHalf === 1 ? 1 : 7;
        const prevEndMonth = prevHalf === 1 ? 6 : 12;

        return {
            preset,
            range: {
                from: `${year}-${String(startMonth).padStart(2, '0')}-01`,
                to: `${year}-${String(endMonth).padStart(2, '0')}-${String(daysInMonth(year, endMonth)).padStart(2, '0')}`,
            },
            previousRange: {
                from: `${prevYear}-${String(prevStartMonth).padStart(2, '0')}-01`,
                to: `${prevYear}-${String(prevEndMonth).padStart(2, '0')}-${String(daysInMonth(prevYear, prevEndMonth)).padStart(2, '0')}`,
            },
            label: `H${currentHalf} ${year}`,
            previousLabel: `H${prevHalf} ${prevYear}`,
        };
    }

    if (preset === 'yearly') {
        const prevYear = year - 1;
        return {
            preset,
            range: {
                from: `${year}-01-01`,
                to: `${year}-12-31`,
            },
            previousRange: {
                from: `${prevYear}-01-01`,
                to: `${prevYear}-12-31`,
            },
            label: String(year),
            previousLabel: String(prevYear),
        };
    }

    if (isValidFinancialRange(customRange)) {
        const previousRange = getPreviousCustomRange(customRange);
        return {
            preset: 'custom',
            range: { from: customRange.from, to: customRange.to },
            previousRange,
            label: `${customRange.from} → ${customRange.to}`,
            previousLabel: `${previousRange.from} → ${previousRange.to}`,
        };
    }

    // Fallback to current Cairo month if custom range is incomplete/invalid.
    return resolveReportPeriod('monthly', null, now);
}
