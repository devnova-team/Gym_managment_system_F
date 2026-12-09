import { describe, expect, it } from 'vitest';
import {
    getPreviousCustomRange,
    inclusiveDayCount,
    isValidFinancialRange,
    resolveReportPeriod,
} from '@/features/reports/domain/financialPeriods';
import {
    buildFinancialLineItems,
    calculateMetricComparison,
    calculateProfitMarginPercent,
    calculateSharePercent,
    isFinancialPeriodEmpty,
    signedDecimalToMinorUnits,
} from '@/features/reports/domain/financialCalculations';
import { formatEgpMoney } from '@/shared/utils/money';

describe('financialPeriods', () => {
    it('resolves monthly and previous monthly ranges in Africa/Cairo', () => {
        const now = new Date('2026-01-15T10:00:00Z');
        const resolved = resolveReportPeriod('monthly', null, now);

        expect(resolved.range).toEqual({ from: '2026-01-01', to: '2026-01-31' });
        expect(resolved.previousRange).toEqual({ from: '2025-12-01', to: '2025-12-31' });
    });

    it('resolves quarterly and previous quarterly ranges across year boundary', () => {
        const q1Date = new Date('2026-02-10T10:00:00Z');
        const q1 = resolveReportPeriod('quarterly', null, q1Date);
        expect(q1.range).toEqual({ from: '2026-01-01', to: '2026-03-31' });
        expect(q1.previousRange).toEqual({ from: '2025-10-01', to: '2025-12-31' });

        const q3Date = new Date('2026-08-10T10:00:00Z');
        const q3 = resolveReportPeriod('quarterly', null, q3Date);
        expect(q3.range).toEqual({ from: '2026-07-01', to: '2026-09-30' });
        expect(q3.previousRange).toEqual({ from: '2026-04-01', to: '2026-06-30' });
    });

    it('resolves half-yearly and yearly ranges with leap year support', () => {
        const h1Leap = resolveReportPeriod('halfYearly', null, new Date('2024-03-01T10:00:00Z'));
        expect(h1Leap.range).toEqual({ from: '2024-01-01', to: '2024-06-30' });
        expect(h1Leap.previousRange).toEqual({ from: '2023-07-01', to: '2023-12-31' });

        const yearly = resolveReportPeriod('yearly', null, new Date('2026-06-01T10:00:00Z'));
        expect(yearly.range).toEqual({ from: '2026-01-01', to: '2026-12-31' });
        expect(yearly.previousRange).toEqual({ from: '2025-01-01', to: '2025-12-31' });
    });

    it('resolves custom range and equal-length preceding range', () => {
        const resolved = resolveReportPeriod('custom', { from: '2026-10-10', to: '2026-10-19' });
        expect(inclusiveDayCount(resolved.range)).toBe(10);
        expect(resolved.previousRange).toEqual({ from: '2026-09-30', to: '2026-10-09' });
        expect(inclusiveDayCount(resolved.previousRange)).toBe(10);
    });

    it('validates calendar dates and rejects invalid or reversed ranges', () => {
        expect(isValidFinancialRange({ from: '2026-02-28', to: '2026-03-01' })).toBe(true);
        expect(isValidFinancialRange({ from: '2026-02-30', to: '2026-03-01' })).toBe(false);
        expect(isValidFinancialRange({ from: '2026-05-10', to: '2026-05-01' })).toBe(false);
        expect(() => getPreviousCustomRange({ from: '2026-05-10', to: '2026-05-01' })).toThrow();
    });
});

describe('financialCalculations', () => {
    it('detects empty financial periods accurately', () => {
        expect(isFinancialPeriodEmpty({
            subscription_revenue: '0.00',
            store_revenue: '0.00',
            total_revenue: '0.00',
            total_expenses: '0.00',
            net_profit: '0.00',
        })).toBe(true);

        expect(isFinancialPeriodEmpty({
            subscription_revenue: '0.00',
            store_revenue: '0.00',
            total_revenue: '0.00',
            total_expenses: '10.00',
            net_profit: '-10.00',
        })).toBe(false);
    });

    it('calculates profit margin safely for positive, zero revenue, and negative net profit', () => {
        expect(calculateProfitMarginPercent({
            subscription_revenue: '800.00',
            store_revenue: '200.00',
            total_revenue: '1000.00',
            total_expenses: '250.00',
            net_profit: '750.00',
        })).toBe('75.0');

        expect(calculateProfitMarginPercent({
            subscription_revenue: '0.00',
            store_revenue: '0.00',
            total_revenue: '0.00',
            total_expenses: '150.00',
            net_profit: '-150.00',
        })).toBeNull();

        expect(calculateProfitMarginPercent({
            subscription_revenue: '100.00',
            store_revenue: '0.00',
            total_revenue: '100.00',
            total_expenses: '150.00',
            net_profit: '-50.00',
        })).toBe('-50.0');
    });

    it('preserves precision for large BigInt monetary values', () => {
        const largeMinor = signedDecimalToMinorUnits('999999999999.99');
        expect(largeMinor).toBe(BigInt('99999999999999'));
        expect(formatEgpMoney(largeMinor!, 'en')).toContain('999,999,999,999.99 EGP');
    });

    it('calculates stream shares and favorable/adverse comparisons', () => {
        expect(calculateSharePercent('750.00', '1000.00')).toBe('75.0');
        expect(calculateSharePercent('100.00', '0.00')).toBeNull();

        const expenseDrop = calculateMetricComparison('400.00', '500.00', true);
        expect(expenseDrop?.variance).toBe('-100.00');
        expect(expenseDrop?.percentChange).toBe('-20.0%');
        expect(expenseDrop?.isFavorable).toBe(true);

        const items = buildFinancialLineItems(
            {
                subscription_revenue: '900.00',
                store_revenue: '100.00',
                total_revenue: '1000.00',
                total_expenses: '400.00',
                net_profit: '600.00',
            },
            {
                subscription_revenue: '800.00',
                store_revenue: '200.00',
                total_revenue: '1000.00',
                total_expenses: '500.00',
                net_profit: '500.00',
            },
        );
        expect(items).toHaveLength(5);
        expect(items[4].id).toBe('net_profit');
        expect(items[4].variance).toBe('100.00');
        expect(items[4].percentChange).toBe('+20.0%');
    });
});
