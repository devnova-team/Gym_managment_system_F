import React from 'react';
import { useTranslation } from 'react-i18next';
import { RiWallet3Line, RiCheckLine } from 'react-icons/ri';
import { DynamicFormModal } from '@/shared/components/ui/DynamicForm/index';
import DynamicFormFields from '@/features/expenses/screens/Expenses/form/dynamicFormFields';

const ExpenseFormModal = ({
    opened,
    onClose,
    visibleMonths = [],
    onJumpToMonth,
}) => {
    const { t } = useTranslation();
    const { form } = DynamicFormFields({
        onClose,
        visibleMonths,
        onJumpToMonth,
    });

    return (
        <DynamicFormModal
            opened={opened}
            onClose={onClose}
            title={t('finance.recordExpense', 'Record New Expense')}
            subtitle={t('finance.expensesSubtitle', 'Log and monitor facility rent, staff payroll, bills, and upkeep costs.')}
            icon={<RiWallet3Line size={20} className="text-[#85F40F]" />}
            fields={form.fields}
            validationSchema={form.validationSchema}
            defaultValues={form.defaultValues}
            onSubmit={form.onSubmit}
            isLoading={form.isLoading}
            size="lg"
            submitText={t('finance.recordExpense', 'Record Expense')}
            submitIcon={<RiCheckLine size={18} />}
            cancelText={t('common.cancel', 'Cancel')}
        />
    );
};

export default ExpenseFormModal;
