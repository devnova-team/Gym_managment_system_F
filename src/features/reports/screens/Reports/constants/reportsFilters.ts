import type { ReportPeriodPreset } from '@/features/reports/types';

export type ReportPeriodOption = {
    key: ReportPeriodPreset;
    label: string;
};

const REPORT_PERIOD_DEFS: Array<{
    key: ReportPeriodPreset;
    labelKey: string;
    fallback: string;
}> = [
    { key: 'monthly', labelKey: 'finance.monthly', fallback: 'Monthly' },
    { key: 'quarterly', labelKey: 'finance.quarterly', fallback: 'Quarterly' },
    { key: 'halfYearly', labelKey: 'finance.halfYearly', fallback: 'Half-Yearly' },
    { key: 'yearly', labelKey: 'finance.yearly', fallback: 'Yearly' },
    { key: 'custom', labelKey: 'finance.customPeriod', fallback: 'Custom Range' },
];

export const getReportPeriods = (
    t: (key: string, fallback: string) => string = (_key, fallback) => fallback,
): ReportPeriodOption[] => REPORT_PERIOD_DEFS.map((period) => ({
    key: period.key,
    label: t(period.labelKey, period.fallback),
}));

export default getReportPeriods;
