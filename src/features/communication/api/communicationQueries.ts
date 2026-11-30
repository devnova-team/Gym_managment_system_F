import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';

export const communicationKeys = {
    all: queryKeys.communication,
    segmentedMembers: (params: Record<string, unknown> = {}) => [...queryKeys.communication, 'segmented-members', params] as const,
    templates: () => [...queryKeys.communication, 'templates'] as const,
};

export const useSegmentedMembersQuery = (params: Record<string, unknown> = {}) => useQuery({
    queryKey: communicationKeys.segmentedMembers(params),
    queryFn: ({ signal }) => apiRequest('/members/segmented', { params, signal }),
});

export const useMessageTemplatesQuery = () => useQuery({
    queryKey: communicationKeys.templates(),
    queryFn: ({ signal }) => apiRequest('/message-templates', { signal }),
});

export const useUpdateMessageTemplateMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, ...patch }: { id: string | number } & Record<string, unknown>) => apiRequest(
            `/message-templates/${encodeURIComponent(id)}`,
            { method: 'PUT', body: patch },
        ),
        onSuccess: () => Promise.all([
            queryClient.invalidateQueries({ queryKey: communicationKeys.all }),
            queryClient.invalidateQueries({ queryKey: queryKeys.members }),
        ]),
    });
};
