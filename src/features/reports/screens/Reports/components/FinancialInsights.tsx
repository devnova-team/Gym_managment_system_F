import React from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Stack, Text, Group, ThemeIcon } from '@mantine/core';
import { RiLightbulbLine } from 'react-icons/ri';
import { formatEgpMoney, type MoneyLocale } from '@/shared/utils/money';
import {
    calculateMetricComparison,
    calculateSharePercent,
    signedDecimalToMinorUnits,
} from '@/features/reports/domain/financialCalculations';
import type { FinancialSummaryData, ResolvedReportPeriod } from '@/features/reports/types';

type FinancialInsightsProps = {
    summary: FinancialSummaryData;
    previousSummary: FinancialSummaryData | null;
    profitMargin: string | null;
    resolvedPeriod: ResolvedReportPeriod;
    isDarkMode: boolean;
};

const FinancialInsights = ({
    summary,
    previousSummary,
    profitMargin,
    resolvedPeriod,
    isDarkMode,
}: FinancialInsightsProps) => {
    const { t, i18n } = useTranslation();
    const moneyLocale: MoneyLocale = i18n.dir() === 'rtl' ? 'ar' : 'en';

    const totalRevenueMinor = signedDecimalToMinorUnits(summary.total_revenue) ?? BigInt(0);
    const netProfitMinor = signedDecimalToMinorUnits(summary.net_profit) ?? BigInt(0);
    const subMinor = signedDecimalToMinorUnits(summary.subscription_revenue) ?? BigInt(0);
    const storeMinor = signedDecimalToMinorUnits(summary.store_revenue) ?? BigInt(0);

    const subShare = calculateSharePercent(summary.subscription_revenue, summary.total_revenue);
    const storeShare = calculateSharePercent(summary.store_revenue, summary.total_revenue);
    const netComp = calculateMetricComparison(summary.net_profit, previousSummary?.net_profit);

    const insights: string[] = [];

    if (netProfitMinor < BigInt(0)) {
        insights.push(
            t('finance.insightNetLoss', {
                defaultValue: 'Operating expenses exceeded total revenue by {{amount}} during {{period}}.',
                amount: formatEgpMoney(-netProfitMinor, moneyLocale),
                period: resolvedPeriod.label,
            }),
        );
    } else if (netProfitMinor > BigInt(0)) {
        insights.push(
            t('finance.insightNetProfit', {
                defaultValue: 'Net profit reached {{amount}}{{margin}} during {{period}}.',
                amount: formatEgpMoney(netProfitMinor, moneyLocale),
                margin: profitMargin !== null ? ` (${profitMargin}% margin)` : '',
                period: resolvedPeriod.label,
            }),
        );
    }

    if (totalRevenueMinor > BigInt(0) && subShare !== null && storeShare !== null) {
        const primaryStream = subMinor >= storeMinor
            ? t('finance.subRevenue', 'Subscriptions')
            : t('finance.storeSales', 'Store Sales');
        const primaryShare = subMinor >= storeMinor ? subShare : storeShare;
        insights.push(
            t('finance.insightRevenueDriver', {
                defaultValue: '{{stream}} accounted for {{share}}% of total revenue.',
                stream: primaryStream,
                share: primaryShare,
            }),
        );
    }

    if (netComp && netComp.percentChange !== null) {
        insights.push(
            t('finance.insightComparison', {
                defaultValue: 'Net profit changed by {{percent}} ({{variance}}) compared to {{prevPeriod}}.',
                percent: netComp.percentChange,
                variance: formatEgpMoney(
                    signedDecimalToMinorUnits(netComp.variance) ?? BigInt(0),
                    moneyLocale,
                ),
                prevPeriod: resolvedPeriod.previousLabel,
            }),
        );
    }

    if (insights.length === 0) return null;

    return (
        <Card
            radius="lg"
            p="lg"
            style={{
                backgroundColor: isDarkMode ? '#0e1517' : '#ffffff',
                borderColor: isDarkMode ? 'rgba(51, 65, 85, 0.8)' : '#e2e8f0',
                borderRadius: '16px',
            }}
            className="border shadow-smoothCard"
        >
            <Stack gap="sm">
                <Group gap="xs">
                    <ThemeIcon size={28} radius="md" color="lime" variant="light">
                        <RiLightbulbLine size={16} />
                    </ThemeIcon>
                    <Text size="sm" fw={800} style={{ color: isDarkMode ? '#ffffff' : '#0f172a' }}>
                        {t('finance.contextualInsights', 'Financial Insights')}
                    </Text>
                </Group>
                <ul className="space-y-1.5 list-disc ps-5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    {insights.map((line, index) => (
                        <li key={index}>{line}</li>
                    ))}
                </ul>
            </Stack>
        </Card>
    );
};

export default FinancialInsights;
