'use client';

import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Box, Button, Stack } from '@mantine/core';
import { useTheme } from '@/shared/providers/ThemeContext';
import { useExpenses } from '@/features/expenses/screens/Expenses/hooks/useExpenses';
import ExpensesHeader from '@/features/expenses/screens/Expenses/components/ExpensesHeader';
import ExpensesStatsCards from '@/features/expenses/screens/Expenses/components/ExpensesStatsCards';
import ExpenseFilters from '@/features/expenses/screens/Expenses/components/ExpenseFilters';
import ExpensesTable from '@/features/expenses/screens/Expenses/table/index';
import ExpenseCategoryChart from '@/features/expenses/screens/Expenses/components/ExpenseCategoryChart';
import ExpenseFormModal from '@/features/expenses/screens/Expenses/form/index';
import ExpensesSkeleton from '@/features/expenses/screens/Expenses/components/ExpensesSkeleton';
import ExpensesEmptyState from '@/features/expenses/screens/Expenses/components/ExpensesEmptyState';
import { useSearchParams } from '@/shared/hooks/useSearchParams';

const Expenses = () => {
    const { t } = useTranslation();
    const { isDarkMode } = useTheme();
    const tableHeaderRef = useRef(null);
    const data = useExpenses();
    const [, setSearchParams] = useSearchParams() as [
        URLSearchParams,
        (nextInit: URLSearchParams | ((previous: URLSearchParams) => URLSearchParams), options?: { replace?: boolean }) => void,
    ];
    const jumpToMonth = (month: string) => {
        const [year, monthNumber] = month.split('-');
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            next.set('period', 'month');
            next.set('year', year);
            next.set('value', String(Number(monthNumber)));
            next.delete('page');
            return next;
        }, { replace: true });
    };
    const periodLabel = data.period.type === 'year'
        ? String(data.period.year)
        : data.resolved.months.length === 1
            ? data.resolved.months[0]
            : `${data.resolved.months[0]} – ${data.resolved.months[data.resolved.months.length - 1]}`;

    if (data.listLoading && data.expenses.length === 0) {
        return <ExpensesSkeleton isDarkMode={isDarkMode} />;
    }

    return (
        <Box className="w-full pb-10 transition-all duration-300">
            <Stack gap="xl">
                <ExpensesHeader
                    onOpenAddModal={data.handleOpenAddModal}
                    onRefresh={data.refetch}
                    isFetching={data.listFetching || data.summaryLoading}
                    isDarkMode={isDarkMode}
                />

                {data.summaryLoading ? (
                    <ExpensesSkeleton isDarkMode={isDarkMode} />
                ) : data.summaryIncomplete ? (
                    <Alert color="rose" title={t('finance.summaryIncomplete', 'Summary incomplete')}>
                        <Button size="xs" variant="light" onClick={data.refetchSummaries}>
                            {t('common.retry', 'Retry failed months')}
                        </Button>
                    </Alert>
                ) : (
                    <ExpensesStatsCards stats={data.stats} isDarkMode={isDarkMode} periodLabel={periodLabel} />
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    <div className="lg:col-span-6">
                        <ExpenseFilters
                            period={data.period}
                            selectedCategory={data.category}
                            setPeriodType={data.setPeriodType}
                            setPeriodYear={data.setPeriodYear}
                            setPeriodValue={data.setPeriodValue}
                            setSelectedCategory={data.setSelectedCategory}
                            clearFilters={data.clearFilters}
                            isDarkMode={isDarkMode}
                        />
                    </div>
                    <div className="lg:col-span-6">
                        {data.summaryIncomplete ? (
                            <Alert color="rose">{t('finance.summaryIncomplete', 'Summary unavailable')}</Alert>
                        ) : (
                            <ExpenseCategoryChart
                                categoryTotals={data.categoryTotals}
                                isDarkMode={isDarkMode}
                                periodLabel={periodLabel}
                            />
                        )}
                    </div>
                </div>

                {data.listError ? (
                    <Alert color="rose" title={t('common.errorOccurred', 'Could not load expenses')}>
                        <Button size="xs" variant="light" onClick={() => data.refetchList()}>
                            {t('common.retry', 'Retry')}
                        </Button>
                    </Alert>
                ) : data.isEmpty ? (
                    <ExpensesEmptyState onOpenAddModal={data.handleOpenAddModal} isDarkMode={isDarkMode} />
                ) : (
                    <ExpensesTable
                        expenses={data.expenses}
                        totalCount={data.totalCount}
                        page={data.page}
                        setPage={data.setPage}
                        pageSize={data.pageSize}
                        totalPages={data.totalPages}
                        onOpenAddModal={data.handleOpenAddModal}
                        isDarkMode={isDarkMode}
                        scrollRef={tableHeaderRef}
                        isFetching={data.listFetching}
                    />
                )}
            </Stack>

            <ExpenseFormModal
                opened={data.isAddModalOpen}
                onClose={data.handleCloseModal}
                visibleMonths={data.resolved.months}
                onJumpToMonth={jumpToMonth}
            />
        </Box>
    );
};

export default Expenses;
