import React from 'react';
import { useTranslation } from 'react-i18next';
import { Grid, Card, Group, Stack, Text, Title, Badge, ThemeIcon, Skeleton } from '@mantine/core';
import {
    RiMoneyDollarCircleLine,
    RiShieldCheckLine,
    RiStore2Line,
    RiWallet3Line,
    RiExchangeDollarLine,
    RiPercentLine,
} from 'react-icons/ri';
import { FiTrendingUp, FiTrendingDown, FiMinus } from 'react-icons/fi';
import { formatEgpMoney, type MoneyLocale } from '@/shared/utils/money';
import {
    calculateMetricComparison,
    calculateSharePercent,
    signedDecimalToMinorUnits,
} from '@/features/reports/domain/financialCalculations';
import type { FinancialSummaryData } from '@/features/reports/types';

type FinancialKPICardsProps = {
    summary: FinancialSummaryData;
    previousSummary: FinancialSummaryData | null;
    profitMargin: string | null;
    isPreviousLoading: boolean;
    isDarkMode: boolean;
};

type KpiCardConfig = {
    id: string;
    title: string;
    subtitle: string;
    value: string;
    deltaText: string | null;
    isFavorable: boolean;
    isNeutral: boolean;
    icon: React.ReactNode;
    accent: string;
    iconBg: string;
};

const FinancialKPICards = ({
    summary,
    previousSummary,
    profitMargin,
    isPreviousLoading,
    isDarkMode,
}: FinancialKPICardsProps) => {
    const { t, i18n } = useTranslation();
    const moneyLocale: MoneyLocale = i18n.dir() === 'rtl' ? 'ar' : 'en';

    const formatAmount = (amount: string) => {
        const minor = signedDecimalToMinorUnits(amount);
        return minor !== null ? formatEgpMoney(minor, moneyLocale) : amount;
    };

    const subShare = calculateSharePercent(summary.subscription_revenue, summary.total_revenue);
    const storeShare = calculateSharePercent(summary.store_revenue, summary.total_revenue);

    const totalRevComp = calculateMetricComparison(summary.total_revenue, previousSummary?.total_revenue);
    const subRevComp = calculateMetricComparison(summary.subscription_revenue, previousSummary?.subscription_revenue);
    const storeRevComp = calculateMetricComparison(summary.store_revenue, previousSummary?.store_revenue);
    const expenseComp = calculateMetricComparison(summary.total_expenses, previousSummary?.total_expenses, true);
    const netProfitComp = calculateMetricComparison(summary.net_profit, previousSummary?.net_profit);

    const netProfitMinor = signedDecimalToMinorUnits(summary.net_profit) ?? BigInt(0);
    const isLoss = netProfitMinor < BigInt(0);

    const cards: KpiCardConfig[] = [
        {
            id: 'total_revenue',
            title: t('finance.grossRevenue', 'Total Revenue'),
            subtitle: totalRevComp
                ? `${t('finance.previous', 'Prev')}: ${formatAmount(totalRevComp.previousValue)}`
                : t('finance.combinedRevenue', 'Subscriptions + Store Sales'),
            value: formatAmount(summary.total_revenue),
            deltaText: totalRevComp?.percentChange ?? null,
            isFavorable: totalRevComp?.isFavorable ?? true,
            isNeutral: totalRevComp?.isNeutral ?? true,
            icon: <RiMoneyDollarCircleLine size={20} />,
            accent: '#10B981',
            iconBg: 'rgba(16, 185, 129, 0.15)',
        },
        {
            id: 'subscription_revenue',
            title: t('finance.subRevenue', 'Subscription Revenue'),
            subtitle: subShare !== null
                ? `${subShare}% ${t('finance.ofTotalRevenue', 'of total revenue')}`
                : t('finance.noRevenueRecorded', 'No revenue recorded'),
            value: formatAmount(summary.subscription_revenue),
            deltaText: subRevComp?.percentChange ?? null,
            isFavorable: subRevComp?.isFavorable ?? true,
            isNeutral: subRevComp?.isNeutral ?? true,
            icon: <RiShieldCheckLine size={20} />,
            accent: '#06B6D4',
            iconBg: 'rgba(6, 182, 212, 0.15)',
        },
        {
            id: 'store_revenue',
            title: t('finance.storeSales', 'Store Revenue'),
            subtitle: storeShare !== null
                ? `${storeShare}% ${t('finance.ofTotalRevenue', 'of total revenue')}`
                : t('finance.noRevenueRecorded', 'No revenue recorded'),
            value: formatAmount(summary.store_revenue),
            deltaText: storeRevComp?.percentChange ?? null,
            isFavorable: storeRevComp?.isFavorable ?? true,
            isNeutral: storeRevComp?.isNeutral ?? true,
            icon: <RiStore2Line size={20} />,
            accent: '#3B82F6',
            iconBg: 'rgba(59, 130, 246, 0.15)',
        },
        {
            id: 'total_expenses',
            title: t('finance.operatingExpenses', 'Total Expenses'),
            subtitle: expenseComp
                ? `${t('finance.previous', 'Prev')}: ${formatAmount(expenseComp.previousValue)}`
                : t('finance.recordedExpenses', 'Recorded operating expenses'),
            value: formatAmount(summary.total_expenses),
            deltaText: expenseComp?.percentChange ?? null,
            isFavorable: expenseComp?.isFavorable ?? true,
            isNeutral: expenseComp?.isNeutral ?? true,
            icon: <RiWallet3Line size={20} />,
            accent: '#F43F5E',
            iconBg: 'rgba(244, 63, 94, 0.15)',
        },
        {
            id: 'net_profit',
            title: t('finance.netProfit', 'Net Profit'),
            subtitle: netProfitComp
                ? `${t('finance.previous', 'Prev')}: ${formatAmount(netProfitComp.previousValue)}`
                : isLoss
                    ? t('finance.netLossNote', 'Expenses exceed revenue')
                    : t('finance.netProfitNote', 'Total revenue minus expenses'),
            value: formatAmount(summary.net_profit),
            deltaText: netProfitComp?.percentChange ?? null,
            isFavorable: netProfitComp?.isFavorable ?? !isLoss,
            isNeutral: netProfitComp?.isNeutral ?? true,
            icon: <RiExchangeDollarLine size={20} />,
            accent: isLoss ? '#F43F5E' : '#85F40F',
            iconBg: isLoss ? 'rgba(244, 63, 94, 0.15)' : 'rgba(133, 244, 15, 0.15)',
        },
        {
            id: 'profit_margin',
            title: t('finance.profitMargin', 'Profit Margin'),
            subtitle: t('finance.profitMarginFormula', '(Net Profit / Total Revenue) × 100'),
            value: profitMargin !== null ? `${profitMargin}%` : t('common.notAvailable', 'N/A'),
            deltaText: null,
            isFavorable: !isLoss,
            isNeutral: profitMargin === null,
            icon: <RiPercentLine size={20} />,
            accent: '#A855F7',
            iconBg: 'rgba(168, 85, 247, 0.15)',
        },
    ];

    return (
        <Grid gap="md">
            {cards.map((card) => (
                <Grid.Col key={card.id} span={{ base: 12, sm: 6, lg: 4 }}>
                    <Card
                        radius="lg"
                        p="lg"
                        style={{
                            backgroundColor: isDarkMode ? '#0e1517' : '#ffffff',
                            borderColor: isDarkMode ? 'rgba(51, 65, 85, 0.8)' : '#e2e8f0',
                            borderRadius: '16px',
                        }}
                        className="h-full border shadow-smoothCard flex flex-col justify-between gap-3"
                    >
                        <Group justify="space-between" align="flex-start" wrap="nowrap">
                            <Stack gap={2} className="min-w-0">
                                <Text size="xs" fw={700} tt="uppercase" c="dimmed">
                                    {card.title}
                                </Text>
                                <Text size="xs" c="dimmed" truncate>
                                    {card.subtitle}
                                </Text>
                            </Stack>
                            <ThemeIcon
                                size={38}
                                radius="xl"
                                style={{ backgroundColor: card.iconBg, color: card.accent }}
                            >
                                {card.icon}
                            </ThemeIcon>
                        </Group>

                        <Title
                            order={3}
                            style={{ color: isDarkMode ? '#ffffff' : '#0f172a' }}
                            className="text-xl sm:text-2xl font-black tracking-tight"
                        >
                            {card.value}
                        </Title>

                        <div className="min-h-6 flex items-center">
                            {isPreviousLoading && card.id !== 'profit_margin' ? (
                                <Skeleton height={20} width={96} radius="xl" />
                            ) : card.deltaText !== null ? (
                                <Badge
                                    variant="light"
                                    size="sm"
                                    radius="md"
                                    color={card.isNeutral ? 'gray' : card.isFavorable ? 'teal' : 'red'}
                                    leftSection={
                                        card.isNeutral ? (
                                            <FiMinus size={12} />
                                        ) : card.isFavorable ? (
                                            <FiTrendingUp size={12} />
                                        ) : (
                                            <FiTrendingDown size={12} />
                                        )
                                    }
                                >
                                    {card.deltaText} {t('finance.vsPrevious', 'vs prev')}
                                </Badge>
                            ) : (
                                <Text size="xs" c="dimmed">
                                    {t('finance.comparisonUnavailable', 'No prior baseline')}
                                </Text>
                            )}
                        </div>
                    </Card>
                </Grid.Col>
            ))}
        </Grid>
    );
};

export default FinancialKPICards;
