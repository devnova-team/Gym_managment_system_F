import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';

export const remindersKeys = {
    all: queryKeys.reminders,
    list: () => [...queryKeys.reminders, 'list'] as const,
};

export const useRemindersQuery = () => useQuery({
    queryKey: remindersKeys.list(),
    queryFn: ({ signal }) => apiRequest('/reminders', { signal }),
});

export const useCreateReminderMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (reminderData: Record<string, unknown>) => apiRequest(
            '/reminders',
            { method: 'POST', body: reminderData },
        ),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: remindersKeys.all }),
    });
};
