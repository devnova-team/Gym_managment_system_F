import React from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Stack, Card, Text, Button } from '@mantine/core';
import { useTheme } from '@/shared/providers/ThemeContext';
import { getApiErrorMessage } from '@/shared/utils/apiErrors';
import { useFinancialReport } from '@/features/reports/screens/Reports/hooks/useFinancialReport';

import ReportsHeader from '@/features/reports/screens/Reports/components/ReportsHeader';
import PeriodSelector from '@/features/reports/screens/Reports/components/PeriodSelector';
import FinancialKPICards from '@/features/reports/screens/Reports/components/FinancialKPICards';
import FinancialInsights from '@/features/reports/screens/Reports/components/FinancialInsights';
import ExpenseCategoriesList from '@/features/reports/screens/Reports/components/ExpenseCategoriesList';
import ReportsTable from '@/features/reports/screens/Reports/table/index';
import FinancialEmptyState from '@/features/reports/screens/Reports/components/FinancialEmptyState';
import FinancialSkeleton from '@/features/reports/screens/Reports/components/FinancialSkeleton';

const Reports = () => {
    const { t } = useTranslation();
    const { isDarkMode } = useTheme();

    const {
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
        isLoading,
        isError,
        error,
        refetch,
        isPreviousLoading,
        exportToPDF,
    } = useFinancialReport();

    if (isLoading) {
        return <FinancialSkeleton isDarkMode={isDarkMode} />;
    }

    return (
        <Box className={`w-full transition-all duration-300 ease-in-out ${isPeriodEmpty ? 'pb-2' : 'pb-10'}`}>
            <Stack gap={isPeriodEmpty ? 'md' : 'xl'}>
                <ReportsHeader
                    resolvedPeriod={resolvedPeriod}
                    canExport={Boolean(summary && !isPeriodEmpty)}
                    onExportPDF={(language) => void exportToPDF(language)}
                    isDarkMode={isDarkMode}
                />

                <PeriodSelector
                    selectedPeriod={selectedPeriod}
                    onSelectPeriod={setSelectedPeriod}
                    customRange={customRange}
                    onApplyCustomRange={applyCustomRange}
                    isDarkMode={isDarkMode}
                />

                {isError ? (
                    <Card
                        radius="lg"
                        p="xl"
                        className="border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-center space-y-3"
                    >
                        <Text size="sm" fw={700} className="text-rose-600 dark:text-rose-400">
                            {getApiErrorMessage(error, t)}
                        </Text>
                        <div className="flex justify-center">
                            <Button variant="light" color="red" radius="md" onClick={() => void refetch()}>
                                {t('common.retry', 'Retry')}
                            </Button>
                        </div>
                    </Card>
                ) : isPeriodEmpty || !summary ? (
                    <FinancialEmptyState
                        onSelectMonthly={() => setSelectedPeriod('monthly')}
                        isDarkMode={isDarkMode}
                    />
                ) : (
                    <>
                        <FinancialKPICards
                            summary={summary}
                            previousSummary={previousSummary}
                            profitMargin={profitMargin}
                            isPreviousLoading={isPreviousLoading}
                            isDarkMode={isDarkMode}
                        />

                        <FinancialInsights
                            summary={summary}
                            previousSummary={previousSummary}
                            profitMargin={profitMargin}
                            resolvedPeriod={resolvedPeriod}
                            isDarkMode={isDarkMode}
                        />

                        <div className="w-full space-y-3">
                            <div className="space-y-0.5">
                                <h3 className="text-base font-black text-slate-800 dark:text-white">
                                    {t('finance.statementTitle', 'Financial Statement & Period Comparison')}
                                </h3>
                                <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                                    {resolvedPeriod.label} {t('finance.vsPreviousPeriod', 'vs')} {resolvedPeriod.previousLabel}
                                </p>
                            </div>

                            <ReportsTable
                                lineItems={lineItems}
                                isPreviousLoading={isPreviousLoading}
                                isDarkMode={isDarkMode}
                            />
                        </div>

                        <ExpenseCategoriesList isDarkMode={isDarkMode} />
                    </>
                )}
            </Stack>
        </Box>
    );
};

export default Reports;
