import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Doughnut } from 'react-chartjs-2';
import '@/shared/utils/chartConfig';
import { Card, Box, Title, Text } from '@mantine/core';
import { EXPENSE_CATEGORIES } from '@/features/expenses/types';
import { decimalStringToMinorUnits, formatEgpMoney, minorUnitsToDecimal } from '@/shared/utils/money';

const COLORS = ['#8B5CF6', '#10B981', '#F59E0B', '#06B6D4', '#F97316'];

const ExpenseCategoryChart = ({ categoryTotals = {}, isDarkMode, periodLabel }) => {
    const { t, i18n } = useTranslation();
    const locale = i18n.language?.startsWith('ar') ? 'ar' : 'en';
    const values = EXPENSE_CATEGORIES.map((category) => {
        const minor = decimalStringToMinorUnits(categoryTotals[category] ?? '0.00') ?? globalThis.BigInt(0);
        return minor;
    });
    const total = values.reduce((sum, value) => sum + value, globalThis.BigInt(0));
    const chartData = useMemo(() => ({
        labels: EXPENSE_CATEGORIES.map((category) => t(`finance.${category}`, category)),
        datasets: [{
            data: total === globalThis.BigInt(0) ? [1] : values.map((value) => Number(value)),
            backgroundColor: total === globalThis.BigInt(0)
                ? [isDarkMode ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.06)']
                : COLORS,
            borderWidth: 2,
        }],
    }), [isDarkMode, total, t]); // values is derived deterministically

    return (
        <Card radius="lg" p="lg" style={{
            backgroundColor: isDarkMode ? '#0e1517' : '#ffffff',
            borderColor: isDarkMode ? 'rgba(51,65,85,.8)' : '#e2e8f0',
        }} className="border h-full">
            <Title order={4}>{t('finance.expensesBreakdown', 'Expense Breakdown')}</Title>
            <Text size="xs" c="dimmed">{periodLabel}</Text>
            <Box className="h-64 relative mt-4">
                <Doughnut data={chartData} options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '75%',
                    plugins: { legend: { display: false } },
                }} />
                {total === globalThis.BigInt(0) && (
                    <Text ta="center" size="sm" className="absolute inset-0 flex items-center justify-center">
                        {t('common.noData', 'No data')}
                    </Text>
                )}
            </Box>
            <Text ta="center" fw={800}>{formatEgpMoney(minorUnitsToDecimal(total), locale)}</Text>
        </Card>
    );
};

export default ExpenseCategoryChart;
