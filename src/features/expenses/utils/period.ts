import { lastDayOfMonth } from '@/shared/utils/date';
import type { ExpensePeriod } from '@/features/expenses/utils/params';

export function resolveExpensePeriod(period: ExpensePeriod) {
    let startMonth = 1;
    let endMonth = 12;
    if (period.type === 'month') {
        startMonth = period.value ?? 1;
        endMonth = startMonth;
    } else if (period.type === 'quarter') {
        startMonth = ((period.value ?? 1) - 1) * 3 + 1;
        endMonth = startMonth + 2;
    } else if (period.type === 'half') {
        startMonth = ((period.value ?? 1) - 1) * 6 + 1;
        endMonth = startMonth + 5;
    }
    const months = Array.from(
        { length: endMonth - startMonth + 1 },
        (_, index) => `${period.year}-${String(startMonth + index).padStart(2, '0')}`,
    );
    return {
        months,
        from: `${period.year}-${String(startMonth).padStart(2, '0')}-01`,
        to: lastDayOfMonth(`${period.year}-${String(endMonth).padStart(2, '0')}`),
    };
}

export function periodToUrl(period: ExpensePeriod, category?: string, page = 1) {
    const params = new URLSearchParams();
    params.set('period', period.type);
    params.set('year', String(period.year));
    if (period.value !== undefined) params.set('value', String(period.value));
    if (category) params.set('category', category);
    if (page > 1) params.set('page', String(page));
    return `?${params.toString()}`;
}
