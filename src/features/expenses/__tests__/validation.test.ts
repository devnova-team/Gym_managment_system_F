import { describe, expect, it } from 'vitest';
import { expenseBaseSchema, expenseFormSchema, expenseMonthSchema } from '@/features/expenses/validation/expenseValidation';

describe('expense schemas', () => {
    it('strips gym_id and accepts a valid base payload', async () => {
        await expect(expenseBaseSchema.validate(
            { category: 'rent', amount: 12.5, expense_date: '2026-02-28', notes: '  rent  ', gym_id: 99 },
            { stripUnknown: true },
        ).then((value) => value)).resolves.toEqual({
            category: 'rent',
            amount: 12.5,
            expense_date: '2026-02-28',
            notes: 'rent',
        });
    });

    it.each([
        ['', false],
        ['0', false],
        ['-5', false],
        ['0.001', false],
        ['1,000', false],
        ['1e3', false],
        ['letters', false],
        ['١٢٣', false],
        ['10000000.01', false],
        ['0.01', true],
        ['12.3', true],
        ['10000000', true],
    ])('form amount %s is accepted=%s', async (amount, accepted) => {
        const payload = {
            category: 'rent',
            amount,
            expense_date: '2026-02-28',
        };
        const result = await expenseFormSchema.isValid(payload);
        if (accepted && !result) {
            await expenseFormSchema.validate(payload).catch((error) => {
                throw new Error(error.errors.join(','));
            });
        }
        expect(result).toBe(accepted);
    });

    it('rejects invalid dates and categories in the base schema', async () => {
        await expect(expenseBaseSchema.isValid({ category: 'rent ', amount: 1, expense_date: '2026-02-30' })).resolves.toBe(false);
        await expect(expenseBaseSchema.isValid({ category: 'RENT', amount: 1, expense_date: '2026-02-28' })).resolves.toBe(false);
        await expect(expenseBaseSchema.isValid({ category: 'rent', amount: 1, expense_date: '2026-13-01' })).resolves.toBe(false);
    });

    it('validates real months', async () => {
        await expect(expenseMonthSchema.isValid('2026-02')).resolves.toBe(true);
        await expect(expenseMonthSchema.isValid('2026-13')).resolves.toBe(false);
    });
});
