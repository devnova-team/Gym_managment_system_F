import React, { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { RiCalendarLine, RiMoneyDollarCircleLine, RiPriceTag3Line, RiStickyNoteLine } from 'react-icons/ri';
import TextInputField from '@/shared/components/ui/Forms/TextInputField';
import SelectField from '@/shared/components/ui/Forms/SelectField';
import DateField from '@/shared/components/ui/Forms/DateField';
import { useToast } from '@/shared/providers/ToastContext';
import { ApiError } from '@/shared/api/httpClient';
import { expenseKeys, useCreateExpenseMutation } from '@/features/expenses/api/expensesQueries';
import { expenseFormSchema } from '@/features/expenses/validation/expenseValidation';
import { EXPENSE_CATEGORIES, type CreateExpenseInput } from '@/features/expenses/types';
import { todayInCairo } from '@/shared/utils/date';

const inputClasses = {
    input: 'bg-slate-50! dark:bg-white/5! border-slate-200! dark:border-white/10! text-slate-900! dark:text-white! rounded-xl!',
    label: 'text-xs! font-bold! text-slate-700! dark:text-slate-200! mb-1.5!',
    description: 'text-[11px] text-slate-400 mb-1',
    dropdown: 'bg-white! dark:bg-[#0e1517]! border border-slate-200! dark:border-white/10! rounded-xl! shadow-xl',
    option: 'text-xs! font-medium! hover:bg-slate-100! dark:hover:bg-white/10! rounded-lg!',
};

export const getExpenseDefaultValues = () => ({
    category: 'rent',
    amount: '',
    expense_date: todayInCairo(),
    notes: '',
});

export const mapBackendExpenseErrors = (
    data: unknown,
    setError: (field: string, error: { type: string; message: string }) => void,
    t: any,
) => {
    const errors = (data as { errors?: Record<string, unknown> } | null)?.errors;
    if (!errors || typeof errors !== 'object') return false;
    let mapped = false;
    for (const [field, value] of Object.entries(errors)) {
        if (!['category', 'amount', 'expense_date', 'notes'].includes(field) || !Array.isArray(value)) continue;
        const message = String(value[0] ?? 'finance.errors.amountInvalid');
        setError(field, { type: 'server', message: String(t(message, message)) });
        mapped = true;
    }
    return mapped;
};

export const DynamicFormFields = ({
    onClose,
    visibleMonths = [],
    onJumpToMonth,
}: {
    onClose?: () => void;
    visibleMonths?: string[];
    onJumpToMonth?: (month: string) => void;
} = {}) => {
    const { t } = useTranslation();
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const createMutation = useCreateExpenseMutation();

    const categoryOptions = useMemo(
        () => EXPENSE_CATEGORIES.map((category) => ({
            value: category,
            label: t(`finance.${category}`, category),
        })),
        [t],
    );

    const onSubmit = useCallback(async (data: CreateExpenseInput & { amount: number | string }, helpers) => {
        helpers?.clearErrors?.();
        try {
            const payload: CreateExpenseInput = {
                category: data.category,
                amount: Number(data.amount),
                expense_date: String(data.expense_date),
                ...(typeof data.notes === 'string' && data.notes.trim()
                    ? { notes: data.notes.trim() }
                    : {}),
            };
            const response = await createMutation.createExpense(payload);
            const month = String(response?.data?.expense_date ?? payload.expense_date).slice(0, 7);

            helpers?.reset?.();
            onClose?.();

            const outsideVisiblePeriod = !visibleMonths.includes(month);
            toast.success(
                t(outsideVisiblePeriod ? 'finance.expenseSavedOtherMonth' : 'finance.expenseSavedMonth', {
                    month,
                }),
                5000,
                outsideVisiblePeriod && onJumpToMonth
                    ? {
                        label: t('finance.jumpToMonth', 'Jump to month'),
                        onClick: () => onJumpToMonth(month),
                    }
                    : null,
            );
        } catch (error) {
            if (error instanceof ApiError && error.status === 422) {
                const mapped = mapBackendExpenseErrors(error.data, helpers?.setError, t);
                if (!mapped) toast.error(t('common.errorOccurred', 'Please check the submitted values.'));
                return;
            }
            if (error instanceof ApiError && error.status === 401) return;
            if (error instanceof ApiError && error.status === 403) {
                toast.error(t('finance.permissionDenied', 'You do not have permission to record expenses.'));
                return;
            }
            if (
                !(error instanceof ApiError)
                || [502, 503, 504].includes(error.status)
            ) {
                await queryClient.invalidateQueries({
                    queryKey: expenseKeys.list(),
                    refetchType: 'active',
                });
                toast.warning(t('finance.expenseUnconfirmed', 'We could not confirm the result. Check the expense list before trying again.'));
                return;
            }
            toast.error(t('common.errorOccurred', 'An error occurred. Please try again.'));
        }
    }, [createMutation, onClose, queryClient, toast, t, visibleMonths]);

    return {
        form: {
            fields: [
                {
                    id: 'category',
                    name: 'category',
                    colSpan: 6,
                    component: ({ field, error }) => (
                        <SelectField
                            {...field}
                            label={t('finance.category', 'Category')}
                            data={categoryOptions}
                            error={error ? t(String(error)) : undefined}
                            required
                            leftSection={<RiPriceTag3Line size={16} className="text-slate-400" />}
                            classNames={inputClasses}
                        />
                    ),
                },
                {
                    id: 'amount',
                    name: 'amount',
                    colSpan: 6,
                    component: ({ field, error }) => (
                        <TextInputField
                            {...field}
                            value={field.value ?? ''}
                            type="text"
                            inputMode="decimal"
                            label={t('finance.amount', 'Amount (EGP)')}
                            placeholder="0.00"
                            error={error ? t(String(error)) : undefined}
                            required
                            leftSection={<RiMoneyDollarCircleLine size={16} className="text-emerald-500" />}
                            rightSection={<span className="text-[11px] font-bold text-slate-400 pe-2">EGP</span>}
                            classNames={inputClasses}
                        />
                    ),
                },
                {
                    id: 'expense_date',
                    name: 'expense_date',
                    colSpan: 12,
                    component: ({ field, error }) => (
                        <DateField
                            {...field}
                            label={t('finance.date', 'Expense Date')}
                            error={error ? t(String(error)) : undefined}
                            required
                            minDate="2000-01-01"
                            leftSection={<RiCalendarLine size={16} className="text-slate-400" />}
                            classNames={inputClasses}
                        />
                    ),
                },
                {
                    id: 'notes',
                    name: 'notes',
                    colSpan: 12,
                    component: ({ field, error }) => (
                        <TextInputField
                            {...field}
                            textarea
                            value={field.value ?? ''}
                            label={t('finance.notes', 'Notes')}
                            placeholder={t('finance.notesPlaceholder', 'Optional notes or details...')}
                            error={error ? t(String(error)) : undefined}
                            minRows={2.5}
                            autosize
                            leftSection={<RiStickyNoteLine size={16} className="text-slate-400" />}
                            classNames={inputClasses}
                        />
                    ),
                },
            ],
            validationSchema: expenseFormSchema,
            onSubmit,
            isLoading: createMutation.isPending,
            defaultValues: getExpenseDefaultValues(),
        },
    };
};

export default DynamicFormFields;
