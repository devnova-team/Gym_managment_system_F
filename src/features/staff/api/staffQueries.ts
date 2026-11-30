import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';

export type StaffRole = 'receptionist' | 'coach' | 'trainer' | 'owner';

export type StaffMember = {
    id: number;
    name: string;
    phone: string;
    email: string | null;
    role: StaffRole;
    created_at: string;
};

export type CreateStaffRequest = {
    name: string;
    phone: string;
    password: string;
    role: Extract<StaffRole, 'receptionist' | 'coach'>;
};

type StaffListResponse = {
    success: boolean;
    message: string;
    data: { staff: StaffMember[] };
};

type CreateStaffResponse = {
    success: boolean;
    message: string;
    data: { staff: StaffMember };
};

export const staffKeys = {
    all: queryKeys.staff,
    list: () => [...queryKeys.staff, 'list'] as const,
};

export const useStaffQuery = () => useQuery({
    queryKey: staffKeys.list(),
    queryFn: ({ signal }): Promise<StaffListResponse> => apiRequest('/staff', { signal }),
});

export const useCreateStaffMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (staffData: CreateStaffRequest): Promise<CreateStaffResponse> => apiRequest(
            '/staff',
            { method: 'POST', body: staffData },
        ),
        onSuccess: (response) => {
            if (!response.success) return;

            queryClient.setQueryData<StaffListResponse>(staffKeys.list(), (current) => {
                const staff = current?.data.staff ?? [];
                if (staff.some((member) => member.id === response.data.staff.id)) {
                    return current;
                }

                return {
                    success: true,
                    message: current?.message ?? response.message,
                    data: { staff: [response.data.staff, ...staff] },
                };
            });
        },
    });
};

export const useShiftsQuery = (params: Record<string, unknown> = {}) => useQuery({
    queryKey: [...queryKeys.shifts, params],
    queryFn: ({ signal }) => apiRequest('/shifts', { params, signal }),
});

export const useCreateShiftMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (shiftData: Record<string, unknown>) => apiRequest(
            '/shifts',
            { method: 'POST', body: shiftData },
        ),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.shifts }),
    });
};

export const useStaffAttendanceMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (attendanceData: Record<string, unknown>) => apiRequest(
            '/staff/attendance',
            { method: 'POST', body: attendanceData },
        ),
        onSuccess: () => Promise.all([
            queryClient.invalidateQueries({ queryKey: queryKeys.staff }),
            queryClient.invalidateQueries({ queryKey: queryKeys.shifts }),
        ]),
    });
};
