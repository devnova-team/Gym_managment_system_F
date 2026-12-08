import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';
import { reminderChanged } from '@/shared/api/invalidation';
import { isRealCalendarDate } from '@/shared/utils/date';
import {
    ApiResponseEnvelopeError,
    isApiRecord,
    unwrapApiEnvelope,
} from '@/shared/api/responseEnvelope';

export type ReminderApiItem = {
    id: string | number;
    title: string;
    due_date: string;
    reminder_note: string | null;
    status: string;
};

function parseReminderList(data: unknown): ReminderApiItem[] {
    const endpoint = '/reminders';
    const items = Array.isArray(data)
        ? data
        : isApiRecord(data) && Array.isArray(data.reminders)
            ? data.reminders
            : isApiRecord(data) && Array.isArray(data.data)
                ? data.data
                : null;
    if (!items) {
        throw new ApiResponseEnvelopeError(endpoint, 'data must contain a reminder array.');
    }

    return items.map((item, index) => {
        if (!isApiRecord(item)) {
            throw new ApiResponseEnvelopeError(endpoint, `data reminder ${index} must be an object.`);
        }
        const { id, title, due_date: dueDate, reminder_note: reminderNote, status } = item;
        if (
            !(typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id)))
            || typeof title !== 'string'
            || !isRealCalendarDate(dueDate)
            || (reminderNote !== null && typeof reminderNote !== 'string')
            || typeof status !== 'string'
        ) {
            throw new ApiResponseEnvelopeError(endpoint, `data reminder ${index} has missing or invalid fields.`);
        }
        const normalizedReminderNote = typeof reminderNote === 'string' ? reminderNote : null;
        return {
            id,
            title,
            due_date: dueDate,
            reminder_note: normalizedReminderNote,
            status,
        };
    });
}

export const remindersKeys = {
    all: queryKeys.reminders,
    list: () => [...queryKeys.reminders, 'list'] as const,
    dueRoot: [...queryKeys.reminders, 'due'] as const,
    due: (day: string) => [...queryKeys.reminders, 'due', { status: 'due', day }] as const,
};

export const useRemindersQuery = () => useQuery({
    queryKey: remindersKeys.list(),
    queryFn: async ({ signal }) => unwrapApiEnvelope(
        await apiRequest('/reminders', { signal }),
        '/reminders',
        (data) => parseReminderList(data),
    ),
});

export const dueRemindersQueryOptions = (
    day: string,
    options: { enabled?: boolean; gcTime?: number } = {},
) => queryOptions({
    queryKey: remindersKeys.due(day),
    queryFn: async ({ signal }) => unwrapApiEnvelope(
        await apiRequest('/reminders', { params: { status: 'due' }, signal }),
        '/reminders',
        (data) => parseReminderList(data),
    ),
    staleTime: Infinity,
    gcTime: options.gcTime ?? 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    enabled: options.enabled,
});

export const useCreateReminderMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (reminderData: Record<string, unknown>) => apiRequest(
            '/reminders',
            { method: 'POST', body: reminderData },
        ),
        onSuccess: () => reminderChanged(queryClient),
    });
};
