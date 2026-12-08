export type ReportPeriodPreset =
    | 'monthly'
    | 'quarterly'
    | 'halfYearly'
    | 'yearly'
    | 'custom';

export type FinancialDateRange = {
    from: string;
    to: string;
};

export type ResolvedReportPeriod = {
    preset: ReportPeriodPreset;
    range: FinancialDateRange;
    previousRange: FinancialDateRange;
    label: string;
    previousLabel: string;
};

export type FinancialSummaryData = {
    subscription_revenue: string;
    store_revenue: string;
    total_revenue: string;
    total_expenses: string;
    net_profit: string;
};

export type MetricComparison = {
    previousValue: string;
    variance: string;
    percentChange: string | null;
    isPositiveVariance: boolean;
    isNeutral: boolean;
    isFavorable: boolean;
};

export type FinancialLineItemId =
    | 'subscription_revenue'
    | 'store_revenue'
    | 'total_revenue'
    | 'total_expenses'
    | 'net_profit';

export type FinancialLineItem = {
    id: FinancialLineItemId;
    category: 'revenue' | 'expense' | 'profit';
    nameKey: string;
    nameFallback: string;
    current: string;
    previous: string | null;
    variance: string | null;
    percentChange: string | null;
    isPositiveVariance: boolean;
    isNeutral: boolean;
    isFavorable: boolean;
    isBold: boolean;
    isHighlight: boolean;
};
