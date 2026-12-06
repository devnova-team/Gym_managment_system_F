import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';
import { templateChanged } from '@/shared/api/invalidation';

export const communicationKeys = {
    all: queryKeys.communication,
    segmentedMembersRoot: [...queryKeys.communication, 'segmented-members'] as const,
    segmentedMembers: (params: Record<string, unknown> = {}) => [...queryKeys.communication, 'segmented-members', params] as const,
    templates: () => [...queryKeys.communication, 'templates'] as const,
};

export const segmentedMembersQueryOptions = (
    params: Record<string, unknown> = {},
    options: { enabled?: boolean } = {},
) => queryOptions({
    queryKey: communicationKeys.segmentedMembers(params),
    queryFn: ({ signal }) => apiRequest('/members/segmented', { params, signal }),
    enabled: options.enabled,
});

export const useSegmentedMembersQuery = (params: Record<string, unknown> = {}) =>
    useQuery(segmentedMembersQueryOptions(params));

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
        onSuccess: () => templateChanged(queryClient),
    });
};
