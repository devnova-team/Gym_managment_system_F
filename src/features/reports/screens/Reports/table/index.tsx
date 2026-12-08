import React from 'react';
import { useTranslation } from 'react-i18next';
import { Paper, Table } from '@mantine/core';
import type { MoneyLocale } from '@/shared/utils/money';
import type { FinancialLineItem } from '@/features/reports/types';
import ReportRow from '@/features/reports/screens/Reports/table/ReportRow';

type ReportsTableProps = {
    lineItems: FinancialLineItem[];
    isPreviousLoading: boolean;
    isDarkMode: boolean;
};

const ReportsTable = ({
    lineItems,
    isPreviousLoading,
    isDarkMode,
}: ReportsTableProps) => {
    const { t, i18n } = useTranslation();
    const moneyLocale: MoneyLocale = i18n.dir() === 'rtl' ? 'ar' : 'en';

    return (
        <Paper
            p={{ base: 'xs', sm: 'md' }}
            radius="lg"
            style={{
                backgroundColor: isDarkMode ? '#0e1517' : '#ffffff',
                borderColor: isDarkMode ? 'rgba(51, 65, 85, 0.8)' : '#e2e8f0',
                borderRadius: '16px',
                boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.05)',
            }}
            className="w-full bg-white dark:bg-[#0e1517]! border border-slate-200 dark:border-slate-800 shadow-smoothCard overflow-hidden"
        >
            <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-white/5 scrollbar-thin">
                <Table
                    highlightOnHover
                    verticalSpacing="sm"
                    horizontalSpacing="md"
                    className="w-full text-xs sm:text-sm whitespace-nowrap min-w-160"
                >
                    <Table.Thead className="bg-slate-50 dark:bg-[#0c101d]">
                        <Table.Tr>
                            <Table.Th className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
                                {t('finance.columns.lineItem', 'Line Item')}
                            </Table.Th>
                            <Table.Th className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
                                {t('finance.columns.current', 'Current Period')}
                            </Table.Th>
                            <Table.Th className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
                                {t('finance.columns.previous', 'Previous Period')}
                            </Table.Th>
                            <Table.Th className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
                                {t('finance.columns.variance', 'Variance')}
                            </Table.Th>
                            <Table.Th className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
                                {t('finance.columns.change', 'Change %')}
                            </Table.Th>
                        </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                        {lineItems.map((item) => (
                            <ReportRow
                                key={item.id}
                                item={item}
                                isPreviousLoading={isPreviousLoading}
                                moneyLocale={moneyLocale}
                            />
                        ))}
                    </Table.Tbody>
                </Table>
            </div>
        </Paper>
    );
};

export default ReportsTable;
