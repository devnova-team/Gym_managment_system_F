import React from 'react';
import { useTranslation } from 'react-i18next';
import { Table, Tooltip } from '@mantine/core';
import { RiMoreLine } from 'react-icons/ri';
import { formatDate } from '@/shared/utils/formatters';
import { formatEgpMoney } from '@/shared/utils/money';
import { CATEGORY_ICONS, CATEGORY_STYLES } from '@/features/expenses/screens/Expenses/table/categoryStyles';

const ExpenseRow = ({ item, isRTL }) => {
    const { t } = useTranslation();
    const CategoryIcon = CATEGORY_ICONS[item.category] || RiMoreLine;
    const categoryStyle = CATEGORY_STYLES[item.category] || CATEGORY_STYLES.other;
    const notes = typeof item.notes === 'string' ? item.notes : '';

    return (
        <Table.Tr className="hover:bg-slate-50/70 dark:hover:bg-white/4 transition-colors text-xs border-b border-slate-100 dark:border-white/5">
            <Table.Td className="p-3.5">
                <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center border shrink-0 ${categoryStyle}`}>
                        <CategoryIcon size={16} />
                    </div>
                    <span className="font-bold text-slate-800 dark:text-white capitalize whitespace-nowrap">
                        {String(t(`finance.${item.category}`, item.category))}
                    </span>
                </div>
            </Table.Td>
            <Table.Td className="p-3.5">
                {notes ? (
                    <Tooltip label={notes} multiline w={280}>
                        <span className="block max-w-xs truncate">{notes}</span>
                    </Tooltip>
                ) : (
                    <span className="text-slate-400">—</span>
                )}
            </Table.Td>
            <Table.Td className="p-3.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                {formatDate(item.expense_date, isRTL ? 'ar-EG' : 'en-US')}
            </Table.Td>
            <Table.Td className="p-3.5 font-black text-sm text-rose-500 dark:text-rose-400 whitespace-nowrap text-start">
                {formatEgpMoney(item.amount, isRTL ? 'ar' : 'en')}
            </Table.Td>
        </Table.Tr>
    );
};

export default ExpenseRow;
