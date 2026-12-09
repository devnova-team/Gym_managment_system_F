import { useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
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
    signedDecimalToMinorUnits,
} from '@/features/reports/domain/financialCalculations';
import { formatEgpMoney, type MoneyLocale } from '@/shared/utils/money';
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
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();

    const selectedPeriod = parsePeriodPreset(searchParams.get('period'));
    const defaultMonthly = useMemo(() => resolveReportPeriod('monthly'), []);
    const customRange = useMemo<FinancialDateRange>(() => {
        const range = {
            from: searchParams.get('from') ?? defaultMonthly.range.from,
            to: searchParams.get('to') ?? defaultMonthly.range.to,
        };
        return isValidFinancialRange(range) ? range : {
            from: defaultMonthly.range.from,
            to: defaultMonthly.range.to,
        };
    }, [searchParams, defaultMonthly.range.from, defaultMonthly.range.to]);

    const setSelectedPeriod = useCallback((period: ReportPeriodPreset) => {
        setSearchParams((prev: URLSearchParams) => {
            const next = new URLSearchParams(prev);
            if (period === 'monthly') {
                next.delete('period');
            } else {
                next.set('period', period);
            }
            if (period !== 'custom') {
                next.delete('from');
                next.delete('to');
            }
            return next;
        }, { replace: true });
    }, [setSearchParams]);

    const applyCustomRange = useCallback((nextRange: FinancialDateRange) => {
        if (!isValidFinancialRange(nextRange)) return;
        setSearchParams((prev: URLSearchParams) => {
            const next = new URLSearchParams(prev);
            next.set('period', 'custom');
            next.set('from', nextRange.from);
            next.set('to', nextRange.to);
            return next;
        }, { replace: true });
    }, [setSearchParams]);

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

    const exportToPDF = useCallback(async (language: 'ar' | 'en') => {
        if (!summary) return;
        const [{ jsPDF }, html2canvas] = await Promise.all([
            import('jspdf'),
            import('html2canvas'),
        ]);

        const isArabic = language === 'ar';
        const labels = isArabic
            ? {
                title: 'نظام إدارة الجيم - التقرير المالي',
                period: 'الفترة',
                comparison: 'مقارنة بالفترة',
                item: 'البند',
                current: 'الفترة الحالية',
                previous: 'الفترة السابقة',
                variance: 'الفارق',
                profitMargin: 'هامش الربح',
                notAvailable: 'غير متاح',
            }
            : {
                title: 'Gym Management System - Financial Report',
                period: 'Period',
                comparison: 'Comparison Period',
                item: 'Line Item',
                current: 'Current Period',
                previous: 'Previous Period',
                variance: 'Variance',
                profitMargin: 'Profit Margin',
                notAvailable: 'N/A',
            };

        const translatedNames: Record<string, string> = isArabic
            ? {
                subscription_revenue: 'إيرادات الاشتراكات',
                store_revenue: 'إيرادات مبيعات المتجر',
                total_revenue: 'إجمالي الإيرادات',
                total_expenses: 'إجمالي المصروفات التشغيلية',
                net_profit: 'صافي الربح',
            }
            : {};

        const moneyLocale: MoneyLocale = isArabic ? 'ar' : 'en';
        const formatPdfMoney = (value: string | null) => {
            if (value === null) return labels.notAvailable;
            const minor = signedDecimalToMinorUnits(value);
            return minor === null
                ? labels.notAvailable
                : formatEgpMoney(minor, moneyLocale);
        };
        const escapeHtml = (value: string) => value
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#039;');

        const nameForPdf = (item: (typeof lineItems)[number]) => (
            translatedNames[item.id]
            ?? (isArabic ? t(item.nameKey, item.nameFallback) : item.nameFallback)
        );

        const reportElement = document.createElement('div');
        reportElement.dir = isArabic ? 'rtl' : 'ltr';
        reportElement.lang = language;
        reportElement.style.cssText = [
            'position:fixed',
            'left:-10000px',
            'top:0',
            'width:1120px',
            'padding:48px',
            'background:#ffffff',
            'color:#0f172a',
            'font-family:Arial,"Noto Kufi Arabic","Segoe UI",sans-serif',
            'box-sizing:border-box',
            'direction:' + (isArabic ? 'rtl' : 'ltr'),
        ].join(';');

        reportElement.innerHTML = `
            <div style="margin-bottom:24px;">
                <div style="font-size:26px;font-weight:800;margin-bottom:10px;">${escapeHtml(labels.title)}</div>
                <div style="font-size:14px;color:#475569;">${escapeHtml(labels.period)}: ${resolvedPeriod.range.from} → ${resolvedPeriod.range.to}</div>
                <div style="font-size:14px;color:#475569;margin-top:6px;">${escapeHtml(labels.comparison)}: ${resolvedPeriod.previousRange.from} → ${resolvedPeriod.previousRange.to}</div>
            </div>
            <table style="width:100%;border-collapse:collapse;font-size:15px;">
                <thead>
                    <tr style="background:#85F40F;">
                        <th style="text-align:${isArabic ? 'right' : 'left'};padding:14px;border:1px solid #d9e7c5;">${escapeHtml(labels.item)}</th>
                        <th style="text-align:${isArabic ? 'right' : 'left'};padding:14px;border:1px solid #d9e7c5;">${escapeHtml(labels.current)}</th>
                        <th style="text-align:${isArabic ? 'right' : 'left'};padding:14px;border:1px solid #d9e7c5;">${escapeHtml(labels.previous)}</th>
                        <th style="text-align:${isArabic ? 'right' : 'left'};padding:14px;border:1px solid #d9e7c5;">${escapeHtml(labels.variance)}</th>
                    </tr>
                </thead>
                <tbody>
                    ${lineItems.map((item) => `
                        <tr>
                            <td style="padding:14px;border:1px solid #e2e8f0;font-weight:700;">${escapeHtml(nameForPdf(item))}</td>
                            <td dir="${isArabic ? 'rtl' : 'ltr'}" style="padding:14px;border:1px solid #e2e8f0;">${escapeHtml(formatPdfMoney(item.current))}</td>
                            <td dir="${isArabic ? 'rtl' : 'ltr'}" style="padding:14px;border:1px solid #e2e8f0;">${escapeHtml(formatPdfMoney(item.previous))}</td>
                            <td dir="${isArabic ? 'rtl' : 'ltr'}" style="padding:14px;border:1px solid #e2e8f0;">${escapeHtml(formatPdfMoney(item.variance))}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
            <div style="margin-top:24px;font-size:17px;font-weight:800;">
                ${labels.profitMargin}: ${profitMargin !== null ? `${profitMargin}%` : labels.notAvailable}
            </div>
        `;

        document.body.appendChild(reportElement);

        const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
        try {
            const canvas = await html2canvas.default(reportElement, {
                scale: 2,
                backgroundColor: '#ffffff',
                useCORS: true,
            });
            const imageData = canvas.toDataURL('image/png');
            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const margin = 24;
            const availableWidth = pageWidth - (margin * 2);
            const availableHeight = pageHeight - (margin * 2);
            const renderedHeight = (canvas.height * availableWidth) / canvas.width;
            const height = Math.min(renderedHeight, availableHeight);
            const width = canvas.width * (height / canvas.height);
            pdf.addImage(
                imageData,
                'PNG',
                (pageWidth - width) / 2,
                margin,
                width,
                height,
            );
            pdf.save(`GMS_Financial_Report_${isArabic ? 'AR' : 'EN'}_${resolvedPeriod.range.from}_to_${resolvedPeriod.range.to}.pdf`);
        } finally {
            reportElement.remove();
        }
    }, [summary, resolvedPeriod, profitMargin, lineItems, t]);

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
        exportToPDF,
    };
};

export default useFinancialReport;
