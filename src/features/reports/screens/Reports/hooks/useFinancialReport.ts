import { useState, useMemo, useCallback } from 'react';
import { useSearchParams } from '@/shared/hooks/useSearchParams';
import { useFinancialSummaryQuery } from '@/features/reports/api/reportsQueries';
import {
    isValidFinancialRange,
    resolveReportPeriod,
} from '@/features/reports/domain/financialPeriods';
import {
    buildFinancialLineItems,
    calculateProfitMarginPercent,
    isFinancialPeriodEmpty,
} from '@/features/reports/domain/financialCalculations';
import type {
    FinancialDateRange,
    ReportPeriodPreset,
} from '@/features/reports/types';

const VALID_PRESETS: readonly ReportPeriodPreset[] = [
    'monthly',
    'quarterly',
    'halfYearly',
    'yearly',
    'custom',
];

function parsePeriodPreset(value: string | null): ReportPeriodPreset {
    if (value && (VALID_PRESETS as readonly string[]).includes(value)) {
        return value as ReportPeriodPreset;
    }
    return 'monthly';
}

export const useFinancialReport = () => {
    const [searchParams, setSearchParams] = useSearchParams();

    const selectedPeriod = parsePeriodPreset(searchParams.get('period'));
    const defaultMonthly = useMemo(() => resolveReportPeriod('monthly'), []);

    const [customRange, setCustomRange] = useState<FinancialDateRange>(() => ({
        from: defaultMonthly.range.from,
        to: defaultMonthly.range.to,
    }));

    const setSelectedPeriod = useCallback((period: ReportPeriodPreset) => {
        setSearchParams((prev: URLSearchParams) => {
            const next = new URLSearchParams(prev);
            if (period === 'monthly') {
                next.delete('period');
            } else {
                next.set('period', period);
            }
            return next;
        }, { replace: true });
    }, [setSearchParams]);

    const applyCustomRange = useCallback((nextRange: FinancialDateRange) => {
        if (!isValidFinancialRange(nextRange)) return;
        setCustomRange({ from: nextRange.from, to: nextRange.to });
        setSelectedPeriod('custom');
    }, [setSelectedPeriod]);

    const resolvedPeriod = useMemo(
        () => resolveReportPeriod(selectedPeriod, customRange),
        [selectedPeriod, customRange],
    );

    const currentQuery = useFinancialSummaryQuery(resolvedPeriod.range);
    const previousQuery = useFinancialSummaryQuery(resolvedPeriod.previousRange, {
        enabled: currentQuery.isSuccess,
    });

    const summary = currentQuery.data ?? null;
    const previousSummary = previousQuery.data ?? null;

    const isPeriodEmpty = useMemo(
        () => currentQuery.isSuccess && isFinancialPeriodEmpty(summary),
        [currentQuery.isSuccess, summary],
    );

    const profitMargin = useMemo(
        () => calculateProfitMarginPercent(summary),
        [summary],
    );

    const lineItems = useMemo(() => {
        if (!summary) return [];
        return buildFinancialLineItems(summary, previousSummary);
    }, [summary, previousSummary]);

    const exportToCSV = useCallback(() => {
        if (!summary) return;
        const rows: string[][] = [
            ['Gym Management System - Financial Statement'],
            [`Period: ${resolvedPeriod.label} (${resolvedPeriod.range.from} to ${resolvedPeriod.range.to})`],
            [`Comparison Period: ${resolvedPeriod.previousLabel} (${resolvedPeriod.previousRange.from} to ${resolvedPeriod.previousRange.to})`],
            [`Profit Margin: ${profitMargin !== null ? `${profitMargin}%` : 'N/A'}`],
            [''],
            ['Line Item', 'Category', 'Current Period (EGP)', 'Previous Period (EGP)', 'Variance (EGP)', 'Change'],
        ];

        for (const item of lineItems) {
            rows.push([
                `"${item.nameFallback.replace(/"/g, '""')}"`,
                item.category,
                item.current,
                item.previous ?? 'N/A',
                item.variance ?? 'N/A',
                item.percentChange ?? 'N/A',
            ]);
        }

        const csvContent = `data:text/csv;charset=utf-8,\uFEFF${rows.map((r) => r.join(',')).join('\n')}`;
        const link = document.createElement('a');
        link.setAttribute('href', encodeURI(csvContent));
        link.setAttribute(
            'download',
            `GMS_Financial_Report_${resolvedPeriod.range.from}_to_${resolvedPeriod.range.to}.csv`,
        );
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }, [summary, resolvedPeriod, profitMargin, lineItems]);

    return {
        selectedPeriod,
        setSelectedPeriod,
        customRange,
        applyCustomRange,
        resolvedPeriod,
        summary,
        previousSummary,
        profitMargin,
        lineItems,
        isPeriodEmpty,
        isLoading: currentQuery.isLoading,
        isError: currentQuery.isError,
        error: currentQuery.error,
        refetch: currentQuery.refetch,
        isPreviousLoading: previousQuery.isLoading,
        exportToCSV,
    };
};

export default useFinancialReport;
