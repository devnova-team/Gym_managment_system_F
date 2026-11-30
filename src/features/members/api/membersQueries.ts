import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';
import { toList } from '@/shared/utils/apiResponse';

export type Member = {
    id: number | string;
    name: string;
    phone: string;
    email?: string | null;
    photo_url?: string | null;
    join_date: string;
    created_at?: string;
};

export type MemberInput = {
    name: string;
    phone: string;
    join_date: string;
};

type MembersListResponse = {
    success?: boolean;
    message?: string;
    data?: {
        members?: Member[] | { data?: Member[] };
    };
};

type MemberDetailResponse = {
    success?: boolean;
    message?: string;
    data?: {
        member?: Member;
    };
};

export const memberKeys = {
    all: queryKeys.members,
    list: (params: Record<string, unknown> = {}) => [...queryKeys.members, 'list', params] as const,
    detail: (id: string | number) => [...queryKeys.members, 'detail', String(id)] as const,
};

export const membersApi = {
    getMembers: (params: Record<string, unknown> = {}, signal?: AbortSignal): Promise<MembersListResponse> => apiRequest(
        '/members',
        { params, signal },
    ),
    getMemberById: (id: string | number, signal?: AbortSignal): Promise<MemberDetailResponse> => apiRequest(
        `/members/${encodeURIComponent(id)}`,
        { signal },
    ),
    createMember: (memberData: MemberInput): Promise<MemberDetailResponse> => apiRequest(
        '/members',
        { method: 'POST', body: memberData },
    ),
    updateMember: ({ id, ...patch }: { id: string | number } & Partial<MemberInput>): Promise<MemberDetailResponse> => apiRequest(
        `/members/${encodeURIComponent(id)}`,
        { method: 'PUT', body: patch },
    ),
    deleteMember: (id: string | number) => apiRequest(
        `/members/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
    ),
};

const extractMembersList = (response: MembersListResponse | undefined): Member[] => (
    toList(response?.data?.members)
);

export const useMembersQuery = (params: Record<string, unknown> = {}) => useQuery({
    queryKey: memberKeys.list(params),
    queryFn: ({ signal }) => membersApi.getMembers(params, signal),
    select: extractMembersList,
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
});

export const useMemberQuery = (id: string | number | undefined) => {
    const queryClient = useQueryClient();

    return useQuery({
        queryKey: memberKeys.detail(id ?? ''),
        queryFn: ({ signal }) => {
            if (id === undefined || id === '') {
                throw new Error('A member ID is required to load member details.');
            }
            return membersApi.getMemberById(id, signal);
        },
        select: (response: MemberDetailResponse) => response?.data?.member ?? null,
        initialData: () => {
            if (id === undefined || id === '') return undefined;
            const cachedList = queryClient.getQueryData<MembersListResponse>(memberKeys.list({}));
            const match = extractMembersList(cachedList).find((m) => String(m.id) === String(id));
            return match ? { success: true, data: { member: match } } : undefined;
        },
        staleTime: Infinity,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        enabled: id !== undefined && id !== '',
    });
};

export const useCreateMemberMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: membersApi.createMember,
        onSuccess: (response) => {
            const createdMember = response?.data?.member;
            if (createdMember) {
                queryClient.setQueryData<MembersListResponse>(memberKeys.list({}), (old) => {
                    const existing = extractMembersList(old);
                    if (existing.some((m) => String(m.id) === String(createdMember.id))) {
                        return old;
                    }
                    return {
                        ...(old ?? { success: true }),
                        data: {
                            ...old?.data,
                            members: [createdMember, ...existing],
                        },
                    };
                });
                queryClient.setQueryData<MemberDetailResponse>(
                    memberKeys.detail(createdMember.id),
                    { success: true, data: { member: createdMember } },
                );
            } else {
                queryClient.invalidateQueries({ queryKey: memberKeys.all });
            }

            return queryClient.invalidateQueries({
                queryKey: queryKeys.dashboard,
                refetchType: 'active',
            });
        },
    });
};

export const useUpdateMemberMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: membersApi.updateMember,
        onSuccess: (response, { id }) => {
            const updatedMember = response?.data?.member;
            if (updatedMember) {
                queryClient.setQueryData<MembersListResponse>(memberKeys.list({}), (old) => {
                    const existing = extractMembersList(old);
                    return {
                        ...(old ?? { success: true }),
                        data: {
                            ...old?.data,
                            members: existing.map((m) => (
                                String(m.id) === String(id) ? { ...m, ...updatedMember } : m
                            )),
                        },
                    };
                });
                queryClient.setQueryData<MemberDetailResponse>(
                    memberKeys.detail(id),
                    { success: true, data: { member: updatedMember } },
                );
            } else {
                queryClient.invalidateQueries({ queryKey: memberKeys.all });
                queryClient.invalidateQueries({ queryKey: memberKeys.detail(id) });
            }

            return Promise.all([
                queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions, refetchType: 'active' }),
                queryClient.invalidateQueries({ queryKey: queryKeys.dashboard, refetchType: 'active' }),
            ]);
        },
    });
};

export const useDeleteMemberMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: membersApi.deleteMember,
        onSuccess: (_response, id) => {
            queryClient.setQueryData<MembersListResponse>(memberKeys.list({}), (old) => {
                const existing = extractMembersList(old);
                return {
                    ...(old ?? { success: true }),
                    data: {
                        ...old?.data,
                        members: existing.filter((m) => String(m.id) !== String(id)),
                    },
                };
            });
            queryClient.removeQueries({ queryKey: memberKeys.detail(id), exact: true });

            return Promise.all([
                queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions, refetchType: 'active' }),
                queryClient.invalidateQueries({ queryKey: queryKeys.dashboard, refetchType: 'active' }),
            ]);
        },
    });
};
