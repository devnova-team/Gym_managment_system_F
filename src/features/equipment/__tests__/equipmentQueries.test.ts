import { describe, expect, it, vi } from 'vitest';
import {
    deriveMaintenanceStatus,
    equipmentKeys,
    equipmentListQueryOptions,
} from '@/features/equipment/api/equipmentQueries';

describe('equipment query cache', () => {
    it('uses one stable list key and non-refetching cache settings', () => {
        const first = equipmentListQueryOptions();
        const second = equipmentListQueryOptions();

        expect(first.queryKey).toEqual(equipmentKeys.list());
        expect(first.queryKey).toEqual(second.queryKey);
        expect(first.staleTime).toBe(Infinity);
        expect(first.gcTime).toBe(30 * 60 * 1000);
        expect(first.refetchOnMount).toBe(false);
        expect(first.refetchOnWindowFocus).toBe(false);
        expect(first.refetchOnReconnect).toBe(false);
        expect(equipmentListQueryOptions({ enabled: false }).enabled).toBe(false);
    });
});

describe('equipment maintenance status', () => {
    it('marks past dates overdue', () => {
        expect(deriveMaintenanceStatus('2026-12-09', '2026-12-10')).toBe('overdue');
    });

    it('includes today and the next seven days as due soon', () => {
        expect(deriveMaintenanceStatus('2026-12-10', '2026-12-10')).toBe('due_soon');
        expect(deriveMaintenanceStatus('2026-12-17', '2026-12-10')).toBe('due_soon');
    });

    it('marks dates more than seven days away as ok', () => {
        expect(deriveMaintenanceStatus('2026-12-18', '2026-12-10')).toBe('ok');
    });

    it('does not assign a status when no due date exists', () => {
        expect(deriveMaintenanceStatus(null, '2026-12-10')).toBeNull();
    });
});
