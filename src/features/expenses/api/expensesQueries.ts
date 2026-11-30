import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';

export const expenseKeys = {
    all: queryKeys.expenses,
    list: (params: Record<string, unknown> = {}) => [...queryKeys.expenses, 'list', params] as const,
};

export const useExpensesQuery = (params: Record<string, unknown> = {}) => useQuery({
    queryKey: expenseKeys.list(params),
    queryFn: ({ signal }) => apiRequest('/expenses', { params, signal }),
});

export const useCreateExpenseMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (expenseData: Record<string, unknown>) => apiRequest(
            '/expenses',
            { method: 'POST', body: expenseData },
        ),
        onSuccess: () => Promise.all([
            queryClient.invalidateQueries({ queryKey: expenseKeys.all }),
            queryClient.invalidateQueries({ queryKey: queryKeys.reports }),
            queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
        ]),
    });
};
