import { decimalStringToMinorUnits, minorUnitsToDecimal } from '@/shared/utils/money';
import type {
    FinancialLineItem,
    FinancialSummaryData,
    MetricComparison,
} from '@/features/reports/types';

export function signedDecimalToMinorUnits(value: string): bigint | null {
    const trimmed = value.trim();
    const isNegative = trimmed.startsWith('-');
    const unsigned = isNegative ? trimmed.slice(1) : trimmed;
    const minor = decimalStringToMinorUnits(unsigned);
    if (minor === null) return null;
    return isNegative ? -minor : minor;
}

export function isFinancialPeriodEmpty(summary: FinancialSummaryData | null | undefined): boolean {
    if (!summary) return true;
    const fields = [
        summary.subscription_revenue,
        summary.store_revenue,
        summary.total_revenue,
        summary.total_expenses,
        summary.net_profit,
    ];
    return fields.every((field) => signedDecimalToMinorUnits(field) === BigInt(0));
}

export function calculateProfitMarginPercent(summary: FinancialSummaryData | null | undefined): string | null {
    if (!summary) return null;
    const revenue = signedDecimalToMinorUnits(summary.total_revenue);
    const netProfit = signedDecimalToMinorUnits(summary.net_profit);
    if (revenue === null || netProfit === null || revenue <= BigInt(0)) {
        return null;
    }

    // Scale by 1000 (0.1% precision) in BigInt to avoid floating-point drift.
    const scaledTenths = (netProfit * BigInt(1000)) / revenue;
    const whole = scaledTenths / BigInt(10);
    const tenth = (scaledTenths < BigInt(0) ? -scaledTenths : scaledTenths) % BigInt(10);
    const sign = scaledTenths < BigInt(0) && whole === BigInt(0) ? '-' : '';
    return `${sign}${whole}.${tenth}`;
}

export function calculateSharePercent(part: string, total: string): string | null {
    const partMinor = signedDecimalToMinorUnits(part);
    const totalMinor = signedDecimalToMinorUnits(total);
    if (partMinor === null || totalMinor === null || totalMinor <= BigInt(0)) {
        return null;
    }
    const scaledTenths = (partMinor * BigInt(1000)) / totalMinor;
    const whole = scaledTenths / BigInt(10);
    const tenth = (scaledTenths < BigInt(0) ? -scaledTenths : scaledTenths) % BigInt(10);
    return `${whole}.${tenth}`;
}

export function formatSignedPercentageDelta(
    currentMinor: bigint,
    previousMinor: bigint,
): string | null {
    if (previousMinor === BigInt(0)) return null;
    const delta = currentMinor - previousMinor;
    const absPrev = previousMinor < BigInt(0) ? -previousMinor : previousMinor;
    const scaledTenths = (delta * BigInt(1000)) / absPrev;
    const isNeg = scaledTenths < BigInt(0);
    const absScaled = isNeg ? -scaledTenths : scaledTenths;
    const whole = absScaled / BigInt(10);
    const tenth = absScaled % BigInt(10);
    const sign = delta === BigInt(0) ? '' : isNeg ? '-' : '+';
    return `${sign}${whole}.${tenth}%`;
}

export function calculateMetricComparison(
    currentValue: string,
    previousValue: string | undefined,
    isExpense = false,
): MetricComparison | null {
    if (previousValue === undefined) return null;
    const currentMinor = signedDecimalToMinorUnits(currentValue);
    const previousMinor = signedDecimalToMinorUnits(previousValue);
    if (currentMinor === null || previousMinor === null) return null;

    const varianceMinor = currentMinor - previousMinor;
    const isPositiveVariance = varianceMinor > BigInt(0);
    const isNeutral = varianceMinor === BigInt(0);
    const isFavorable = isNeutral ? true : isExpense ? !isPositiveVariance : isPositiveVariance;

    return {
        previousValue,
        variance: minorUnitsToDecimal(varianceMinor),
        percentChange: formatSignedPercentageDelta(currentMinor, previousMinor),
        isPositiveVariance,
        isNeutral,
        isFavorable,
    };
}

export function buildFinancialLineItems(
    current: FinancialSummaryData,
    previous?: FinancialSummaryData | null,
): FinancialLineItem[] {
    const defs: Array<{
        id: FinancialLineItem['id'];
        category: FinancialLineItem['category'];
        nameKey: string;
        nameFallback: string;
        isBold: boolean;
        isHighlight: boolean;
    }> = [
        {
            id: 'subscription_revenue',
            category: 'revenue',
            nameKey: 'finance.subRevenue',
            nameFallback: 'Subscriptions Revenue',
            isBold: false,
            isHighlight: false,
        },
        {
            id: 'store_revenue',
            category: 'revenue',
            nameKey: 'finance.storeSales',
            nameFallback: 'Store & POS Sales',
            isBold: false,
            isHighlight: false,
        },
        {
            id: 'total_revenue',
            category: 'revenue',
            nameKey: 'finance.grossRevenue',
            nameFallback: 'Total Revenue',
            isBold: true,
            isHighlight: false,
        },
        {
            id: 'total_expenses',
            category: 'expense',
            nameKey: 'finance.operatingExpenses',
            nameFallback: 'Total Operating Expenses',
            isBold: true,
            isHighlight: false,
        },
        {
            id: 'net_profit',
            category: 'profit',
            nameKey: 'finance.netProfit',
            nameFallback: 'Net Profit',
            isBold: true,
            isHighlight: true,
        },
    ];

    return defs.map((def) => {
        const currentValue = current[def.id];
        const previousValue = previous ? previous[def.id] : undefined;
        const comparison = calculateMetricComparison(
            currentValue,
            previousValue,
            def.category === 'expense',
        );

        return {
            id: def.id,
            category: def.category,
            nameKey: def.nameKey,
            nameFallback: def.nameFallback,
            current: currentValue,
            previous: comparison ? comparison.previousValue : null,
            variance: comparison ? comparison.variance : null,
            percentChange: comparison ? comparison.percentChange : null,
            isPositiveVariance: comparison ? comparison.isPositiveVariance : false,
            isNeutral: comparison ? comparison.isNeutral : true,
            isFavorable: comparison ? comparison.isFavorable : true,
            isBold: def.isBold,
            isHighlight: def.isHighlight,
        };
    });
}
