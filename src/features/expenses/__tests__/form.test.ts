import { describe, expect, it, vi } from 'vitest';
import {
    getExpenseDefaultValues,
    mapBackendExpenseErrors,
} from '@/features/expenses/screens/Expenses/form/dynamicFormFields';
import { isRealCalendarDate, todayInCairo } from '@/shared/utils/date';

describe('expense create form foundations', () => {
    it('uses Cairo today and only the contract fields', () => {
        const defaults = getExpenseDefaultValues();
        expect(defaults).toEqual({
            category: 'rent',
            amount: '',
            expense_date: todayInCairo(),
            notes: '',
        });
        expect(Object.keys(defaults).sort()).toEqual([
            'amount',
            'category',
            'expense_date',
            'notes',
        ]);
        expect(isRealCalendarDate(defaults.expense_date)).toBe(true);
    });

    it('maps backend 422 fields and reports unknown fields as unmapped', () => {
        const setError = vi.fn();
        const mapped = mapBackendExpenseErrors({
            errors: {
                amount: ['finance.errors.amountInvalid'],
                expense_date: ['finance.errors.dateInvalid'],
                unknown: ['Unknown server field'],
            },
        }, setError, (key) => key);

        expect(mapped).toBe(true);
        expect(setError).toHaveBeenCalledWith('amount', {
            type: 'server',
            message: 'finance.errors.amountInvalid',
        });
        expect(setError).toHaveBeenCalledWith('expense_date', {
            type: 'server',
            message: 'finance.errors.dateInvalid',
        });
    });

    it('returns unmapped when the 422 has no recognized expense fields', () => {
        const setError = vi.fn();
        const mapped = mapBackendExpenseErrors({
            errors: { unknown: ['Unknown server field'] },
        }, setError, (key) => key);
        expect(mapped).toBe(false);
        expect(setError).not.toHaveBeenCalled();
    });
});
