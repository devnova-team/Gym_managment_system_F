import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';
import { reminderChanged } from '@/shared/api/invalidation';
import { isRealCalendarDate } from '@/shared/utils/date';
import {
    ApiResponseEnvelopeError,
    isApiRecord,
    unwrapApiEnvelope,
} from '@/shared/api/responseEnvelope';
import type {
    CreateReminderRequest,
    ReminderApiItem,
    ReminderMutationResponse,
} from '@/features/reminders/types';

const endpoint = '/reminders';

function parseReminderItem(
    value: unknown,
    index: number | null,
    requireTimestamps: boolean,
): ReminderApiItem {
    if (!isApiRecord(value)) {
        throw new ApiResponseEnvelopeError(
            endpoint,
            index === null
                ? 'data.reminder must be an object.'
                : `data reminder ${index} must be an object.`,
        );
    }

    const { id, title, due_date: dueDate, reminder_note: reminderNote, status } = value;
    if (
        !(typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id)))
        || typeof title !== 'string'
        || !isRealCalendarDate(dueDate)
        || (reminderNote !== null && typeof reminderNote !== 'string')
        || typeof status !== 'string'
    ) {
        throw new ApiResponseEnvelopeError(
            endpoint,
            index === null
                ? 'data.reminder has missing or invalid fields.'
                : `data reminder ${index} has missing or invalid fields.`,
        );
    }

    const createdAt = value.created_at;
    const updatedAt = value.updated_at;
    if (
        requireTimestamps
        && (typeof createdAt !== 'string' || typeof updatedAt !== 'string')
    ) {
        throw new ApiResponseEnvelopeError(endpoint, 'data.reminder timestamps must be strings.');
    }

    return {
        id,
        title,
        due_date: dueDate,
        reminder_note: typeof reminderNote === 'string' ? reminderNote : null,
        status,
        ...(typeof createdAt === 'string' ? { created_at: createdAt } : {}),
        ...(typeof updatedAt === 'string' ? { updated_at: updatedAt } : {}),
    };
}

function parseReminderList(data: unknown): ReminderApiItem[] {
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

    return items.map((item, index) => parseReminderItem(item, index, false));
}

export const remindersKeys = {
    all: queryKeys.reminders,
    list: () => [...queryKeys.reminders, 'list'] as const,
    dueRoot: [...queryKeys.reminders, 'due'] as const,
    due: (day: string) => [...queryKeys.reminders, 'due', { status: 'due', day }] as const,
};

export const remindersQueryOptions = () => queryOptions({
    queryKey: remindersKeys.list(),
    queryFn: async ({ signal }) => unwrapApiEnvelope(
        await apiRequest('/reminders', { signal }),
        '/reminders',
        (data) => parseReminderList(data),
    ),
});

export const useRemindersQuery = () => useQuery(remindersQueryOptions());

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
    const inFlightRef = useRef<Promise<ReminderMutationResponse> | null>(null);

    const mutation = useMutation({
        mutationFn: async (reminderData: CreateReminderRequest): Promise<ReminderMutationResponse> =>
            unwrapApiEnvelope(
                await apiRequest(endpoint, { method: 'POST', body: reminderData }),
                endpoint,
                (data, envelope) => {
                    const candidate = isApiRecord(data) && isApiRecord(data.reminder)
                        ? data.reminder
                        : null;
                    if (!candidate) {
                        throw new ApiResponseEnvelopeError(endpoint, 'data must contain a reminder object.');
                    }
                    return {
                        success: true,
                        message: typeof envelope.message === 'string' ? envelope.message : '',
                        data: {
                            reminder: parseReminderItem(candidate, null, true),
                        },
                    };
                },
            ),
        onSuccess: (response) => {
            queryClient.setQueryData<ReminderApiItem[]>(remindersKeys.list(), (current) => (
                current
                    ? [...current, response.data.reminder]
                        .sort((left, right) => left.due_date.localeCompare(right.due_date))
                    : current
            ));
            void reminderChanged(queryClient);
        },
    });

    const createReminder = (reminderData: CreateReminderRequest) => {
        if (inFlightRef.current) return inFlightRef.current;
        const promise = mutation.mutateAsync(reminderData);
        inFlightRef.current = promise;
        promise.then(() => {
            if (inFlightRef.current === promise) inFlightRef.current = null;
        }, () => {
            if (inFlightRef.current === promise) inFlightRef.current = null;
        });
        return promise;
    };

    return {
        ...mutation,
        createReminder,
    };
};
        