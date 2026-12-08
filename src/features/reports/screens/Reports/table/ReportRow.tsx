import React from 'react';
import { useTranslation } from 'react-i18next';
import { Table, Badge, Skeleton } from '@mantine/core';
import { FiTrendingUp, FiTrendingDown, FiMinus } from 'react-icons/fi';
import { RiExchangeDollarLine, RiArrowUpCircleLine, RiArrowDownCircleLine } from 'react-icons/ri';
import { formatEgpMoney, type MoneyLocale } from '@/shared/utils/money';
import { signedDecimalToMinorUnits } from '@/features/reports/domain/financialCalculations';
import type { FinancialLineItem } from '@/features/reports/types';

type ReportRowProps = {
    item: FinancialLineItem;
    isPreviousLoading: boolean;
    moneyLocale: MoneyLocale;
};

const ReportRow = ({ item, isPreviousLoading, moneyLocale }: ReportRowProps) => {
    const { t } = useTranslation();

    const formatAmount = (value: string | null) => {
        if (value === null) return '—';
        const minor = signedDecimalToMinorUnits(value);
        return minor !== null ? formatEgpMoney(minor, moneyLocale) : value;
    };

    const isHighlight = item.isHighlight;
    const isBold = item.isBold || isHighlight;

    return (
        <Table.Tr
            className={`transition-colors text-xs border-b border-slate-100 dark:border-white/5 ${
                isHighlight
                    ? 'bg-[#85F40F]/10 dark:bg-[#85F40F]/15 font-black text-slate-900 dark:text-white'
                    : isBold
                        ? 'bg-slate-50/80 dark:bg-white/4 font-bold text-slate-900 dark:text-white'
                        : 'hover:bg-slate-50/70 dark:hover:bg-white/3 text-slate-700 dark:text-slate-300'
            }`}
        >
            <Table.Td className="p-3.5">
                <div className="flex items-center gap-2.5">
                    {item.category === 'revenue' && (
                        <div className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 flex items-center justify-center shrink-0">
                            <RiArrowUpCircleLine size={14} />
                        </div>
                    )}
                    {item.category === 'expense' && (
                        <div className="w-6 h-6 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-500 flex items-center justify-center shrink-0">
                            <RiArrowDownCircleLine size={14} />
                        </div>
                    )}
                    {isHighlight && (
                        <div className="w-6 h-6 rounded-lg bg-[#85F40F]/25 border border-[#85F40F]/50 text-[#020617] dark:text-[#85F40F] flex items-center justify-center shrink-0">
                            <RiExchangeDollarLine size={15} />
                        </div>
                    )}
                    <span className={`${isBold ? 'font-black' : 'font-medium'} ${isHighlight ? 'text-[#065F46] dark:text-[#85F40F] text-sm' : 'text-slate-900 dark:text-slate-100'}`}>
                        {t(item.nameKey, item.nameFallback)}
                    </span>
                </div>
            </Table.Td>

            <Table.Td className={`p-3.5 text-start whitespace-nowrap ${isBold ? 'font-black text-sm' : 'font-semibold text-slate-800 dark:text-slate-200'}`}>
                <span className={isHighlight ? 'text-[#065F46] dark:text-[#85F40F]' : ''}>
                    {formatAmount(item.current)}
                </span>
            </Table.Td>

            <Table.Td className="p-3.5 text-start whitespace-nowrap text-slate-600 dark:text-slate-400">
                {isPreviousLoading ? (
                    <Skeleton height={14} width={76} radius="md" />
                ) : (
                    formatAmount(item.previous)
                )}
            </Table.Td>

            <Table.Td className="p-3.5 text-start whitespace-nowrap">
                {isPreviousLoading ? (
                    <Skeleton height={14} width={76} radius="md" />
                ) : (
                    <span
                        className={
                            item.variance === null || item.isNeutral
                                ? 'text-slate-500 dark:text-slate-400'
                                : item.isFavorable
                                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                    : 'text-rose-600 dark:text-rose-400 font-semibold'
                        }
                    >
                        {formatAmount(item.variance)}
                    </span>
                )}
            </Table.Td>

            <Table.Td className="p-3.5 text-start whitespace-nowrap">
                {isPreviousLoading ? (
                    <Skeleton height={18} width={64} radius="xl" />
                ) : item.percentChange !== null ? (
                    <Badge
                        variant="light"
                        size="sm"
                        radius="md"
                        color={item.isNeutral ? 'gray' : item.isFavorable ? 'teal' : 'red'}
                        leftSection={
                            item.isNeutral ? (
                                <FiMinus size={11} />
                            ) : item.isPositiveVariance ? (
                                <FiTrendingUp size={11} />
                            ) : (
                                <FiTrendingDown size={11} />
                            )
                        }
                    >
                        {item.percentChange}
                    </Badge>
                ) : (
                    <span className="text-xs text-slate-400">—</span>
                )}
            </Table.Td>
        </Table.Tr>
    );
};

export default ReportRow;
