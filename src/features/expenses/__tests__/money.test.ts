import { describe, expect, it } from 'vitest';
import {
    compareCategoryTotals,
    expensePercentage,
} from '@/features/expenses/utils/categoryMoney';
import {
    decimalStringToMinorUnits,
    formatEgpMoney,
    minorUnitsToDecimal,
    sumMinorUnits,
} from '@/shared/utils/money';

describe('expense money helpers', () => {
    it('performs exact piastre arithmetic', () => {
        expect(minorUnitsToDecimal(sumMinorUnits(['0.10', '0.20'])!)).toBe('0.30');
        expect(sumMinorUnits(['0.001', '1.00'])).toBeNull();
        expect(decimalStringToMinorUnits('١٢.٣٠')).toBeNull();
    });

    it('formats with exactly two digits and locale currency', () => {
        expect(formatEgpMoney('5000.5', 'en')).toBe('5,000.50 EGP');
        expect(formatEgpMoney('5000.5', 'ar')).toContain('ج.م');
        expect(formatEgpMoney('NaN', 'en')).toBe('Invalid EGP');
    });

    it('compares totals and calculates display-only percentages', () => {
        expect(compareCategoryTotals('10.00', '9.99')).toBe(1);
        expect(compareCategoryTotals('10.00', '10')).toBe(0);
        expect(expensePercentage('25.00', '100.00')).toBe(25);
        expect(expensePercentage('1.00', '0.00')).toBeNull();
    });
});
