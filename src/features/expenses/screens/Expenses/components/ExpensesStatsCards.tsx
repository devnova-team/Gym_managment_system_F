import { useTranslation } from 'react-i18next';
import { Card, Group, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { RiPieChart2Line, RiWallet3Line } from 'react-icons/ri';
import { formatEgpMoney } from '@/shared/utils/money';
import { expensePercentage } from '@/features/expenses/utils/categoryMoney';

const ExpensesStatsCards = ({ stats, isDarkMode, periodLabel }) => {
    const { t, i18n } = useTranslation();
    const locale = i18n.language?.startsWith('ar') ? 'ar' : 'en';
    if (!stats) return null;
    const topKey = stats.topCategory;
    const topMinor = stats.topCategoryMinor;
    const percentage = expensePercentage(topMinor, stats.totalMinor);

    const cards = [
        {
            title: t('finance.totalExpensesPeriod', 'Period Expenses'),
            value: formatEgpMoney(stats.totalMinor, locale),
            subtitle: periodLabel,
            icon: <RiWallet3Line size={20} />,
        },
        {
            title: t('finance.topExpenseCategory', 'Top Spending Category'),
            value: stats.totalMinor === globalThis.BigInt(0)
                ? '—'
                : String(t(`finance.${topKey}`, topKey)),
            subtitle: `${formatEgpMoney(topMinor, locale)}${percentage === null ? '' : ` · ${percentage.toFixed(1)}%`}`,
            icon: <RiPieChart2Line size={20} />,
        },
    ];

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full" aria-label={t('finance.summaryPanel', 'Expense summary')}>
            {cards.map((card) => (
                <Card key={card.title} radius="lg" p="md" style={{
                    backgroundColor: isDarkMode ? '#0e1517' : '#ffffff',
                    borderColor: isDarkMode ? 'rgba(51,65,85,.8)' : '#e2e8f0',
                }} className="border">
                    <Group justify="space-between" align="flex-start">
                        <Stack gap={4}>
                            <Text size="xs" fw={700}>{card.title}</Text>
                            <Title order={3} className="text-xl sm:text-2xl">{card.value}</Title>
                            <Text size="xs" c="dimmed">{card.subtitle}</Text>
                        </Stack>
                        <ThemeIcon radius="xl" size={40} style={{ backgroundColor: 'rgba(133,244,15,.15)', color: '#85F40F' }}>
                            {card.icon}
                        </ThemeIcon>
                    </Group>
                </Card>
            ))}
        </div>
    );
};

export default ExpensesStatsCards;
