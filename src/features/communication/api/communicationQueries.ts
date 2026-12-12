import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';
import { templateChanged } from '@/shared/api/invalidation';
import {
    ApiResponseEnvelopeError,
    isApiRecord,
    unwrapApiEnvelope,
} from '@/shared/api/responseEnvelope';
import {
    SEGMENT_CATEGORIES,
    type MessageTemplate,
    type SegmentCategory,
    type SegmentedMember,
    type SegmentedMembersData,
    type UpdateMessageTemplateInput,
} from '@/features/communication/types';

export const communicationKeys = {
    all: queryKeys.communication,
    segmentedMembersRoot: [...queryKeys.communication, 'segmented-members'] as const,
    segmentedMembers: (params: Record<string, unknown> = {}) =>
        [...queryKeys.communication, 'segmented-members', params] as const,
    templates: () => [...queryKeys.communication, 'templates'] as const,
};

export function parseSegmentedMembers(data: unknown): SegmentedMembersData {
    const endpoint = '/members/segmented';
    if (!isApiRecord(data)) {
        throw new ApiResponseEnvelopeError(endpoint, 'data must be an object.');
    }

    const result = {} as SegmentedMembersData;
    for (const category of SEGMENT_CATEGORIES) {
        const rawList = data[category];
        if (!Array.isArray(rawList)) {
            throw new ApiResponseEnvelopeError(endpoint, `data.${category} must be an array.`);
        }
        result[category] = rawList.map((item, index): SegmentedMember => {
            if (!isApiRecord(item)) {
                throw new ApiResponseEnvelopeError(endpoint, `data.${category}[${index}] must be an object.`);
            }
            const {
                id,
                name,
                phone,
                email,
                subscription_end_date: subscriptionEndDate,
                last_attendance: lastAttendance,
                message,
                whatsapp_url: whatsappUrl,
            } = item;

            if (
                typeof id !== 'number'
                || typeof name !== 'string'
                || typeof phone !== 'string'
                || (email !== null && email !== undefined && typeof email !== 'string')
                || typeof subscriptionEndDate !== 'string'
                || (lastAttendance !== null && lastAttendance !== undefined && typeof lastAttendance !== 'string')
                || typeof message !== 'string'
                || (whatsappUrl !== null && typeof whatsappUrl !== 'string')
            ) {
                throw new ApiResponseEnvelopeError(
                    endpoint,
                    `data.${category}[${index}] has missing or invalid fields.`,
                );
            }

            return {
                id,
                name,
                phone,
                email: email ?? null,
                category,
                subscription_end_date: subscriptionEndDate,
                last_attendance: lastAttendance ?? null,
                message,
                whatsapp_url: whatsappUrl,
            };
        });
    }

    return result;
}

export function parseMessageTemplates(data: unknown): MessageTemplate[] {
    const endpoint = '/message-templates';
    if (!isApiRecord(data) || !Array.isArray(data.templates)) {
        throw new ApiResponseEnvelopeError(endpoint, 'data.templates must be an array.');
    }

    return data.templates.map((item, index): MessageTemplate => {
        if (!isApiRecord(item)) {
            throw new ApiResponseEnvelopeError(endpoint, `data.templates[${index}] must be an object.`);
        }
        const { id, category, template_text: templateText } = item;
        if (
            typeof id !== 'number'
            || typeof category !== 'string'
            || !SEGMENT_CATEGORIES.includes(category as SegmentCategory)
            || typeof templateText !== 'string'
        ) {
            throw new ApiResponseEnvelopeError(
                endpoint,
                `data.templates[${index}] has missing or invalid fields.`,
            );
        }
        return {
            id,
            category: category as SegmentCategory,
            template_text: templateText,
        };
    });
}

export const segmentedMembersQueryOptions = (
    params: Record<string, unknown> = {},
    options: { enabled?: boolean } = {},
) => queryOptions({
    queryKey: communicationKeys.segmentedMembers(params),
    queryFn: async ({ signal }) => unwrapApiEnvelope(
        await apiRequest('/members/segmented', { params, signal }),
        '/members/segmented',
        parseSegmentedMembers,
    ),
    staleTime: 2 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    enabled: options.enabled,
});

export const useSegmentedMembersQuery = (params: Record<string, unknown> = {}) =>
    useQuery(segmentedMembersQueryOptions(params));

export const useMessageTemplatesQuery = () => useQuery({
    queryKey: communicationKeys.templates(),
    queryFn: async ({ signal }) => unwrapApiEnvelope(
        await apiRequest('/message-templates', { signal }),
        '/message-templates',
        parseMessageTemplates,
    ),
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
});

export const useUpdateMessageTemplateMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (payload: UpdateMessageTemplateInput) => apiRequest(
            '/message-templates',
            { method: 'PUT', body: payload },
        ),
        onSuccess: () => templateChanged(queryClient),
    });
};
