import * as yup from 'yup';
import { EXPENSE_CATEGORIES } from '@/features/expenses/types';
import { isRealCalendarDate, isValidMonth } from '@/shared/utils/date';

const amountRegex = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

const transformEmpty = (value: unknown, originalValue: unknown) =>
    originalValue === '' ? undefined : value;

export const expenseBaseSchema = yup.object({
    category: yup.string()
        .oneOf([...EXPENSE_CATEGORIES], 'finance.errors.categoryInvalid')
        .required('finance.errors.categoryRequired'),
    amount: yup.number()
        .transform(transformEmpty)
        .typeError('finance.errors.amountInvalid')
        .test('amount-format', 'finance.errors.amountInvalid', function testAmount(value) {
            const original = String(this.originalValue ?? '').trim();
            return /^\d+(?:\.\d{1,2})?$/.test(original)
                && value !== undefined
                && value > 0
                && value <= 10_000_000;
        })
        .required('finance.errors.amountRequired'),
    expense_date: yup.string()
        .matches(/^\d{4}-\d{2}-\d{2}$/, 'finance.errors.dateInvalid')
        .test('real-date', 'finance.errors.dateInvalid', (value) => isRealCalendarDate(value))
        .required('finance.errors.dateRequired'),
    notes: yup.string()
        .transform((value, originalValue) => {
            if (originalValue === '' || originalValue == null) return undefined;
            return typeof value === 'string' ? value.trim() : value;
        })
        .max(500, 'finance.errors.notesMax')
        .optional(),
});

export const expenseFormSchema = expenseBaseSchema.shape({
    amount: yup.mixed()
        .transform((value, originalValue) => typeof originalValue === 'string' ? originalValue.trim() : originalValue)
        .required('finance.errors.amountRequired')
        .test('amount-text', 'finance.errors.amountInvalid', function validateAmount(_value) {
            const original = typeof this.originalValue === 'string'
                ? this.originalValue.trim()
                : String(this.originalValue ?? '');
            if (original === '') return false;
            if (!/^\d/.test(original) || /[٠-٩]/.test(original)) return false;
            if (!amountRegex.test(original)) return false;
            const amount = Number(original);
            return Number.isFinite(amount) && amount > 0 && amount <= 10_000_000;
        })
        .transform((value) => {
            if (typeof value !== 'string' || !amountRegex.test(value)) return value;
            return Number(value);
        }),
    expense_date: yup.string()
        .matches(/^\d{4}-\d{2}-\d{2}$/, 'finance.errors.dateInvalid')
        .test('real-date', 'finance.errors.dateInvalid', (value) => isRealCalendarDate(value))
        .test('date-lower-bound', 'finance.errors.dateMin', (value) => {
            return typeof value !== 'string' || value >= '2000-01-01';
        })
        .test('date-upper-bound', 'finance.errors.dateMax', function validateUpper(value) {
            if (typeof value !== 'string') return true;
            const parts = value.split('-').map(Number);
            const upper = new Date(`${parts[0]}-01-01T12:00:00Z`);
            upper.setUTCFullYear(parts[0] + 1);
            const todayParts = new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Africa/Cairo',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
            }).formatToParts(new Date());
            const getPart = (type: Intl.DateTimeFormatPartTypes) =>
                todayParts.find((part) => part.type === type)?.value;
            const today = `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
            const upperDate = new Date(`${today.slice(0, 4)}-${today.slice(5, 7)}-${today.slice(8, 10)}T12:00:00Z`);
            upperDate.setUTCFullYear(upperDate.getUTCFullYear() + 1);
            return new Date(`${value}T12:00:00Z`).getTime() <= upperDate.getTime();
        })
        .required('finance.errors.dateRequired'),
});

export const expenseMonthSchema = yup.string()
    .matches(/^\d{4}-\d{2}$/, 'finance.errors.monthInvalid')
    .test('real-month', 'finance.errors.monthInvalid', (value) => isValidMonth(value))
    .required('finance.errors.monthRequired');

export const expenseListParamsSchema = yup.object({
    category: yup.string().oneOf([...EXPENSE_CATEGORIES], 'finance.errors.categoryInvalid').optional(),
    from: yup.string().test('real-from', 'finance.errors.dateInvalid', (value) => value == null || isRealCalendarDate(value)).optional(),
    to: yup.string().test('real-to', 'finance.errors.dateInvalid', (value) => value == null || isRealCalendarDate(value)).optional(),
    page: yup.number().integer('finance.errors.pageInvalid').positive('finance.errors.pageInvalid').optional(),
});
