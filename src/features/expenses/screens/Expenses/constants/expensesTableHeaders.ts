export const EXPENSES_TABLE_HEADERS = [
    { key: 'category', labelKey: 'finance.category', fallback: 'Category', width: '18%' },
    { key: 'notes', labelKey: 'finance.notes', fallback: 'Notes', width: '38%' },
    { key: 'date', labelKey: 'finance.date', fallback: 'Date', width: '18%' },
    { key: 'amount', labelKey: 'finance.amount', fallback: 'Amount', width: '26%' }
];

export const getExpensesTableHeaders = (t = (key, fallback) => fallback) => {
    return EXPENSES_TABLE_HEADERS.map((col) => {
        const header: { label: string; width: string; align?: string } = {
            label: t(col.labelKey, col.fallback),
            width: col.width
        };
        if ('align' in col && col.align) {
            header.align = String(col.align);
        }
        return header;
    });
};

export default getExpensesTableHeaders;