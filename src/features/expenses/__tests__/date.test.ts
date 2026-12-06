import { describe, expect, it } from 'vitest';
import {
    currentMonthInCairo,
    daysInMonth,
    firstDayOfMonth,
    isRealCalendarDate,
    isValidMonth,
    lastDayOfMonth,
    todayInCairo,
} from '@/shared/utils/date';

describe('Cairo calendar dates', () => {
    it('uses Cairo when UTC date differs', () => {
        expect(todayInCairo(new Date('2026-04-30T23:30:00Z'))).toBe('2026-05-01');
        expect(todayInCairo(new Date('2026-04-30T21:30:00Z'))).toBe('2026-05-01');
        expect(todayInCairo(new Date('2026-04-30T20:59:00Z'))).toBe('2026-04-30');
        expect(currentMonthInCairo(new Date('2026-04-30T23:30:00Z'))).toBe('2026-05');
    });

    it('handles month boundaries and leap years', () => {
        expect(daysInMonth(2026, 2)).toBe(28);
        expect(daysInMonth(2028, 2)).toBe(29);
        expect(firstDayOfMonth('2026-03')).toBe('2026-03-01');
        expect(lastDayOfMonth('2026-02')).toBe('2026-02-28');
        expect(lastDayOfMonth('2028-02')).toBe('2028-02-29');
    });

    it('strictly rejects malformed calendar values', () => {
        expect(isRealCalendarDate('2026-02-30')).toBe(false);
        expect(isRealCalendarDate('2028-02-29')).toBe(true);
        expect(isRealCalendarDate('2026-13-01')).toBe(false);
        expect(isValidMonth('2026-13')).toBe(false);
        expect(isValidMonth('2026-02')).toBe(true);
    });
});
