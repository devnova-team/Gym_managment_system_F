import { describe, expect, it, vi } from 'vitest';
import { runWithRequestDeduplication } from '@/shared/api/requestDeduplication';

describe('runWithRequestDeduplication', () => {
    it('shares one promise for concurrent identical requests', async () => {
        const request = vi.fn(async () => {
            await new Promise((resolve) => setTimeout(resolve, 10));
            return { success: true };
        });
        const descriptor = {
            path: '/expenses',
            method: 'POST',
            body: { category: 'rent', amount: 100, expense_date: '2026-12-01' },
        };

        const first = runWithRequestDeduplication(descriptor, request);
        const second = runWithRequestDeduplication(descriptor, request);

        expect(await first).toEqual({ success: true });
        expect(await second).toEqual({ success: true });
        expect(request).toHaveBeenCalledTimes(1);
    });
});
