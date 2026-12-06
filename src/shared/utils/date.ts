export const CAIRO_TIME_ZONE = 'Africa/Cairo';

export type NowProvider = () => Date;

export function cairoDateParts(now: Date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: CAIRO_TIME_ZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(now);
    const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value;
    return {
        year: Number(value('year')),
        month: Number(value('month')),
        day: Number(value('day')),
    };
}

export function todayInCairo(now: Date = new Date()) {
    const { year, month, day } = cairoDateParts(now);
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function currentMonthInCairo(now: Date = new Date()) {
    return todayInCairo(now).slice(0, 7);
}

export function nextCairoMidnight(now: Date = new Date()) {
    const currentDay = todayInCairo(now);
    let lower = now.getTime();
    let upper = lower + 36 * 60 * 60 * 1000;

    while (todayInCairo(new Date(upper)) === currentDay) {
        upper += 12 * 60 * 60 * 1000;
    }

    while (upper - lower > 1) {
        const midpoint = Math.floor((lower + upper) / 2);
        if (todayInCairo(new Date(midpoint)) === currentDay) lower = midpoint;
        else upper = midpoint;
    }

    return new Date(upper);
}

export function isRealCalendarDate(value: unknown): value is string {
    if (typeof value !== 'string' || !/^(\d{4})-(\d{2})-(\d{2})$/.test(value)) return false;
    const [, yearText, monthText, dayText] = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)!;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    if (year < 1 || month < 1 || month > 12 || day < 1) return false;
    return day <= daysInMonth(year, month);
}

export function isValidMonth(value: unknown): value is string {
    if (typeof value !== 'string' || !/^(\d{4})-(\d{2})$/.test(value)) return false;
    const [, yearText, monthText] = value.match(/^(\d{4})-(\d{2})$/)!;
    const year = Number(yearText);
    const month = Number(monthText);
    return year >= 1 && month >= 1 && month <= 12;
}

export function daysInMonth(year: number, month: number) {
    if (month < 1 || month > 12) return 0;
    if (month === 2) {
        const leap = year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
        return leap ? 29 : 28;
    }
    return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function firstDayOfMonth(month: string) {
    return isValidMonth(month) ? `${month}-01` : '';
}

export function lastDayOfMonth(month: string) {
    if (!isValidMonth(month)) return '';
    const [yearText, monthText] = month.split('-');
    return `${month}-${String(daysInMonth(Number(yearText), Number(monthText))).padStart(2, '0')}`;
}
