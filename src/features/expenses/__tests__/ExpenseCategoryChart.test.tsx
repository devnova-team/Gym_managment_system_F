import { Chart } from 'chart.js';
import '@/features/expenses/screens/Expenses/components/ExpenseCategoryChart';
import { describe, expect, it } from 'vitest';

describe('ExpenseCategoryChart', () => {
    it('registers the Chart.js arc element required by Doughnut', () => {
        expect(() => Chart.registry.getElement('arc')).not.toThrow();
    });
});
