import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Group, Stack, Text, Title } from '@mantine/core';
import { FiFilter, FiRefreshCw } from 'react-icons/fi';
import SelectField from '@/shared/components/ui/Forms/SelectField';
import { EXPENSE_CATEGORIES } from '@/features/expenses/types';

const ExpenseFilters = ({
    period,
    selectedCategory,
    setPeriodType,
    setPeriodYear,
    setPeriodValue,
    setSelectedCategory,
    clearFilters,
    isDarkMode,
}) => {
    const { t, i18n } = useTranslation();
    const currentYear = Number(new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Cairo',
        year: 'numeric',
    }).format(new Date()));
    const periodOptions = useMemo(() => [
        { value: 'month', label: t('finance.monthly', 'Monthly') },
        { value: 'quarter', label: t('finance.quarterly', 'Quarterly') },
        { value: 'half', label: t('finance.halfYearly', 'Half-yearly') },
        { value: 'year', label: t('finance.yearly', 'Yearly') },
    ], [t]);
    const yearOptions = useMemo(() => Array.from(
        { length: currentYear + 1 - 2000 + 1 },
        (_, index) => ({ value: String(currentYear + 1 - index), label: String(currentYear + 1 - index) }),
    ), [currentYear]);
    const valueOptions = period.type === 'quarter'
        ? [1, 2, 3, 4].map((value) => ({ value: String(value), label: t('finance.quarterValue', 'Q{{value}}', { value }) }))
        : period.type === 'half'
            ? [1, 2].map((value) => ({ value: String(value), label: t('finance.halfValue', 'H{{value}}', { value }) }))
            : period.type === 'month'
                ? Array.from({ length: 12 }, (_, index) => ({
                    value: String(index + 1),
                    label: new Intl.DateTimeFormat(i18n.language, { month: 'long', timeZone: 'Africa/Cairo' })
                        .format(new Date(Date.UTC(2026, index, 1))),
                }))
                : [];
    const categoryOptions = EXPENSE_CATEGORIES.map((category) => ({
        value: category,
        label: t(`finance.${category}`, category),
    }));

    return (
        <Card radius="lg" p="lg" style={{
            backgroundColor: isDarkMode ? '#0e1517' : '#ffffff',
            borderColor: isDarkMode ? 'rgba(51,65,85,.8)' : '#e2e8f0',
        }} className="border h-full">
            <Stack gap="md">
                <Group justify="space-between">
                    <Group gap="xs"><FiFilter size={18} /><Title order={4}>{t('common.filter', 'Filter')}</Title></Group>
                    {(selectedCategory || period.type !== 'month') && (
                        <Button size="xs" variant="subtle" onClick={clearFilters} leftSection={<FiRefreshCw size={12} />}>
                            {t('common.reset', 'Reset')}
                        </Button>
                    )}
                </Group>
                <Text size="xs">{t('finance.tableCategoryScope', 'Category applies to the table only')}</Text>
                <SelectField name="period" label={t('finance.period', 'Period')} value={period.type}
                    onChange={(value) => setPeriodType(value)} data={periodOptions}
                    control={null} placeholder=""
                    description="" error={null} withAsterisk={false} disabled={false}
                    leftSection={null} classNames={{}} containerClassName="" size="sm" radius="md" />
                <SelectField name="year" label={t('finance.year', 'Year')} value={String(period.year)}
                    onChange={(value) => setPeriodYear(Number(value))} data={yearOptions}
                    control={null} placeholder="" description="" error={null} withAsterisk={false}
                    disabled={false} leftSection={null} classNames={{}} containerClassName="" size="sm" radius="md" />
                {period.type !== 'year' && (
                    <SelectField name="value" label={t('finance.periodValue', 'Month / quarter / half')}
                        value={String(period.value)} onChange={(value) => setPeriodValue(Number(value))}
                        data={valueOptions} control={null} placeholder="" description="" error={null}
                        withAsterisk={false} disabled={false} leftSection={null} classNames={{}} containerClassName=""
                        size="sm" radius="md" />
                )}
                <SelectField name="category" label={t('finance.category', 'Category')}
                    value={selectedCategory ?? null} onChange={(value) => setSelectedCategory(value ?? '')}
                    data={categoryOptions} clearable control={null} placeholder=""
                    description="" error={null} withAsterisk={false} disabled={false}
                    leftSection={null} classNames={{}} containerClassName="" size="sm" radius="md" />
            </Stack>
        </Card>
    );
};

export default ExpenseFilters;
