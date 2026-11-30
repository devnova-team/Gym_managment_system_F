import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';

export const equipmentKeys = {
    all: queryKeys.equipment,
    list: () => [...queryKeys.equipment, 'list'] as const,
};

export const useEquipmentQuery = () => useQuery({
    queryKey: equipmentKeys.list(),
    queryFn: ({ signal }) => apiRequest('/equipment', { signal }),
});

export const useCreateEquipmentMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (equipmentData: Record<string, unknown>) => apiRequest(
            '/equipment',
            { method: 'POST', body: equipmentData },
        ),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: equipmentKeys.all }),
    });
};

export const useUpdateEquipmentMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, ...patch }: { id: string | number } & Record<string, unknown>) => apiRequest(
            `/equipment/${encodeURIComponent(id)}`,
            { method: 'PUT', body: patch },
        ),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: equipmentKeys.all }),
    });
};
