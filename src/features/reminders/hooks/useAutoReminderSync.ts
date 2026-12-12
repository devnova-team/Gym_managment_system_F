import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCreateReminderMutation, useRemindersQuery } from '@/features/reminders/api/remindersQueries';
import { useExpensesQuery } from '@/features/expenses/api/expensesQueries';
import { useEquipmentQuery } from '@/features/equipment/api/equipmentQueries';
import { useStaffQuery } from '@/features/staff/api/staffQueries';
import {
    deriveAutoReminders,
    type AutoReminderCandidate,
    type EquipmentItem,
} from '@/features/reminders/utils/autoReminders';

function extractEquipmentList(raw: unknown): EquipmentItem[] {
    if (!raw || typeof raw !== 'object') return [];
    const record = raw as Record<string, unknown>;
    const data = record.data as Record<string, unknown> | undefined;
    if (data && Array.isArray(data.equipment)) {
        return data.equipment as EquipmentItem[];
    }
    if (Array.isArray(record.equipment)) {
        return record.equipment as EquipmentItem[];
    }
    return [];
}

export function useAutoReminderSync(autoSyncEnabled = true) {
    const remindersQuery = useRemindersQuery();
    const rentExpensesQuery = useExpensesQuery({ category: 'rent', page: 1 });
    const salaryExpensesQuery = useExpensesQuery({ category: 'salaries', page: 1 });
    const equipmentQuery = useEquipmentQuery();
    const staffQuery = useStaffQuery();

    const { mutateAsync: createReminder } = useCreateReminderMutation();
    const inFlightKeysRef = useRef<Set<string>>(new Set());
    const [isSyncing, setIsSyncing] = useState(false);
    const [syncError, setSyncError] = useState<string | null>(null);
    const [lastSyncedCount, setLastSyncedCount] = useState(0);

    const equipmentList = useMemo(
        () => extractEquipmentList(equipmentQuery.data),
        [equipmentQuery.data],
    );

    const staffCount = staffQuery.data?.data?.staff?.length;

    const pendingCandidates = useMemo<AutoReminderCandidate[]>(() => {
        if (!remindersQuery.isSuccess) return [];
        return deriveAutoReminders({
            rentExpenses: rentExpensesQuery.data?.expenses ?? [],
            salaryExpenses: salaryExpensesQuery.data?.expenses ?? [],
            equipment: equipmentList,
            staffCount,
            existingReminders: remindersQuery.data ?? [],
        });
    }, [
        remindersQuery.isSuccess,
        remindersQuery.data,
        rentExpensesQuery.data?.expenses,
        salaryExpensesQuery.data?.expenses,
        equipmentList,
        staffCount,
    ]);

    const syncCandidates = useCallback(async (candidates: AutoReminderCandidate[]) => {
        const toSync = candidates.filter((c) => !inFlightKeysRef.current.has(c.dedupeKey));
        if (toSync.length === 0) return;

        toSync.forEach((c) => inFlightKeysRef.current.add(c.dedupeKey));
        setIsSyncing(true);
        setSyncError(null);

        let synced = 0;
        let failed = 0;

        try {
            const CHUNK_SIZE = 3;
            for (let i = 0; i < toSync.length; i += CHUNK_SIZE) {
                const chunk = toSync.slice(i, i + CHUNK_SIZE);
                const results = await Promise.allSettled(
                    chunk.map((candidate) => createReminder({
                        title: candidate.title,
                        due_date: candidate.due_date,
                        reminder_note: candidate.reminder_note,
                    })),
                );
                for (const result of results) {
                    if (result.status === 'fulfilled') synced += 1;
                    else failed += 1;
                }
            }
            if (synced > 0) setLastSyncedCount((prev) => prev + synced);
            if (failed > 0) {
                setSyncError(`Failed to sync ${failed} automatic reminder(s).`);
            }
        } finally {
            toSync.forEach((c) => inFlightKeysRef.current.delete(c.dedupeKey));
            setIsSyncing(false);
        }
    }, [createReminder]);

    useEffect(() => {
        if (!autoSyncEnabled || pendingCandidates.length === 0) return;
        void syncCandidates(pendingCandidates);
    }, [autoSyncEnabled, pendingCandidates, syncCandidates]);

    const syncNow = useCallback(() => {
        void syncCandidates(pendingCandidates);
    }, [pendingCandidates, syncCandidates]);

    return {
        pendingCandidates,
        pendingCount: pendingCandidates.length,
        isSyncing,
        syncError,
        lastSyncedCount,
        syncNow,
    };
}
