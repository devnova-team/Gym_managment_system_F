import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';
import { isRealCalendarDate, todayInCairo } from '@/shared/utils/date';
import {
    ApiResponseEnvelopeError,
    isApiRecord,
    unwrapApiEnvelope,
} from '@/shared/api/responseEnvelope';
import { equipmentChanged } from '@/shared/api/invalidation';
import type {
    CreateEquipmentRequest,
    DeleteEquipmentResponse,
    Equipment,
    EquipmentListResponse,
    EquipmentMaintenanceStatus,
    EquipmentMutationResponse,
    UpdateEquipmentRequest,
} from '@/features/equipment/types';

export const equipmentKeys = {
    all: queryKeys.equipment,
    list: () => [...queryKeys.equipment, 'list'] as const,
};

function parseOptionalDate(value: unknown, field: string, endpoint: string): string | null {
    if (value === null || value === undefined) return null;
    if (typeof value !== 'string' || !isRealCalendarDate(value)) {
        throw new ApiResponseEnvelopeError(endpoint, `${field} must be a valid calendar date or null.`);
    }
    return value;
}

export function deriveMaintenanceStatus(
    nextMaintenanceDue: string | null,
    today = todayInCairo(),
): EquipmentMaintenanceStatus {
    if (!nextMaintenanceDue) return null;
    if (!isRealCalendarDate(today) || !isRealCalendarDate(nextMaintenanceDue)) return null;
    const [todayYear, todayMonth, todayDay] = today.split('-').map(Number);
    const [dueYear, dueMonth, dueDay] = nextMaintenanceDue.split('-').map(Number);
    const todayNumber = Date.UTC(todayYear, todayMonth - 1, todayDay);
    const dueNumber = Date.UTC(dueYear, dueMonth - 1, dueDay);
    const daysRemaining = Math.round((dueNumber - todayNumber) / 86_400_000);
    if (daysRemaining < 0) return 'overdue';
    if (daysRemaining <= 7) return 'due_soon';
    return 'ok';
}

function parseEquipment(value: unknown, index: number | null, endpoint: string): Equipment {
    if (!isApiRecord(value)) {
        throw new ApiResponseEnvelopeError(endpoint, index === null
            ? 'data.equipment must be an object.'
            : `data.equipment[${index}] must be an object.`);
    }

    const id = value.id;
    if (!(typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id)))) {
        throw new ApiResponseEnvelopeError(endpoint, 'equipment.id must be a string or number.');
    }
    if (typeof value.name !== 'string' || value.name.trim() === '') {
        throw new ApiResponseEnvelopeError(endpoint, 'equipment.name must be a non-empty string.');
    }

    const purchaseDate = parseOptionalDate(value.purchase_date, 'equipment.purchase_date', endpoint);
    const lastMaintenanceDate = parseOptionalDate(value.last_maintenance_date, 'equipment.last_maintenance_date', endpoint);
    const nextMaintenanceDue = parseOptionalDate(value.next_maintenance_due, 'equipment.next_maintenance_due', endpoint);

    const apiStatus = value.maintenance_status;
    const maintenanceStatus = apiStatus === 'overdue' || apiStatus === 'due_soon' || apiStatus === 'ok'
        ? apiStatus
        : deriveMaintenanceStatus(nextMaintenanceDue);

    if (typeof value.created_at !== 'string' || typeof value.updated_at !== 'string') {
        throw new ApiResponseEnvelopeError(endpoint, 'equipment timestamps must be strings.');
    }

    return {
        id,
        name: value.name,
        purchase_date: purchaseDate,
        last_maintenance_date: lastMaintenanceDate,
        next_maintenance_due: nextMaintenanceDue,
        maintenance_status: nextMaintenanceDue ? maintenanceStatus : null,
        created_at: value.created_at,
        updated_at: value.updated_at,
    };
}

export const equipmentListQueryOptions = (
    options: { enabled?: boolean } = {},
) => queryOptions({
    queryKey: equipmentKeys.list(),
    queryFn: async ({ signal }) => unwrapApiEnvelope(
        await apiRequest('/equipment', { signal }),
        '/equipment',
        (data) => {
            if (!isApiRecord(data) || !Array.isArray(data.equipment)) {
                throw new ApiResponseEnvelopeError('/equipment', 'data.equipment must be an array.');
            }
            return {
                success: true,
                message: '',
                data: {
                    equipment: data.equipment.map((item, index) => parseEquipment(item, index, '/equipment')),
                },
            } satisfies EquipmentListResponse;
        },
    ),
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    enabled: options.enabled,
});

export const useEquipmentQuery = (
    options: { enabled?: boolean } = {},
) => useQuery(equipmentListQueryOptions(options));

export const useEquipmentCacheQuery = () => useEquipmentQuery({ enabled: false });

export const useCreateEquipmentMutation = () => {
    const queryClient = useQueryClient();
    const inFlightRef = useRef<Promise<EquipmentMutationResponse> | null>(null);

    const mutation = useMutation({
        mutationFn: async (equipmentData: CreateEquipmentRequest): Promise<EquipmentMutationResponse> =>
            unwrapApiEnvelope(
                await apiRequest('/equipment', { method: 'POST', body: equipmentData }),
                '/equipment',
                (data, envelope) => {
                    const candidate = isApiRecord(data) && isApiRecord(data.equipment)
                        ? data.equipment
                        : data;
                    if (!isApiRecord(candidate)) {
                        throw new ApiResponseEnvelopeError('/equipment', 'data must contain an equipment object.');
                    }
                    const equipment = parseEquipment(candidate, null, '/equipment');
                    return {
                        success: true,
                        message: typeof envelope.message === 'string' ? envelope.message : '',
                        data: { equipment },
                    };
                },
            ),
        onSuccess: (response) => {
            if (!response.success) return;
            queryClient.setQueryData<EquipmentListResponse>(equipmentKeys.list(), (current) => {
                if (!current) return current;
                const equipment = current.data.equipment.some((item) => item.id === response.data.equipment.id)
                    ? current.data.equipment
                    : [response.data.equipment, ...current.data.equipment];
                return { ...current, data: { equipment } };
            });
            void equipmentChanged(queryClient);
        },
    });

    const createEquipment = (equipmentData: CreateEquipmentRequest) => {
        if (inFlightRef.current) return inFlightRef.current;
        const promise = mutation.mutateAsync(equipmentData);
        inFlightRef.current = promise;
        promise.then(() => {
            if (inFlightRef.current === promise) inFlightRef.current = null;
        }, () => {
            if (inFlightRef.current === promise) inFlightRef.current = null;
        });
        return promise;
    };

    return { ...mutation, createEquipment };
};

export const useUpdateEquipmentMutation = () => {
    const queryClient = useQueryClient();
    const inFlightRef = useRef<Promise<EquipmentMutationResponse> | null>(null);

    const mutation = useMutation({
        mutationFn: async ({
            id,
            ...equipmentData
        }: { id: string | number } & UpdateEquipmentRequest): Promise<EquipmentMutationResponse> =>
            unwrapApiEnvelope(
                await apiRequest(`/equipment/${encodeURIComponent(id)}`, {
                    method: 'PUT',
                    body: equipmentData,
                }),
                `/equipment/${id}`,
                (data, envelope) => {
                    const candidate = isApiRecord(data) && isApiRecord(data.equipment)
                        ? data.equipment
                        : data;
                    if (!isApiRecord(candidate)) {
                        const current = queryClient.getQueryData<EquipmentListResponse>(equipmentKeys.list())
                            ?.data.equipment.find((item) => item.id === id);
                        if (!current) {
                            throw new ApiResponseEnvelopeError(`/equipment/${id}`, 'data must contain an equipment object.');
                        }
                        const nextMaintenanceDue = Object.prototype.hasOwnProperty.call(equipmentData, 'next_maintenance_due')
                            ? equipmentData.next_maintenance_due ?? null
                            : current.next_maintenance_due;
                        const fallback: Equipment = {
                            ...current,
                            ...equipmentData,
                            purchase_date: Object.prototype.hasOwnProperty.call(equipmentData, 'purchase_date')
                                ? equipmentData.purchase_date ?? null
                                : current.purchase_date,
                            last_maintenance_date: Object.prototype.hasOwnProperty.call(equipmentData, 'last_maintenance_date')
                                ? equipmentData.last_maintenance_date ?? null
                                : current.last_maintenance_date,
                            next_maintenance_due: nextMaintenanceDue,
                            maintenance_status: deriveMaintenanceStatus(nextMaintenanceDue),
                        };
                        return {
                            success: true,
                            message: typeof envelope.message === 'string' ? envelope.message : '',
                            data: { equipment: fallback },
                        };
                    }
                    const equipment = parseEquipment(candidate, null, `/equipment/${id}`);
                    return {
                        success: true,
                        message: typeof envelope.message === 'string' ? envelope.message : '',
                        data: { equipment },
                    };
                },
            ),
        onSuccess: (response) => {
            if (!response.success) return;
            queryClient.setQueryData<EquipmentListResponse>(equipmentKeys.list(), (current) => {
                if (!current) return current;
                return {
                    ...current,
                    data: {
                        equipment: current.data.equipment.map((item) =>
                            item.id === response.data.equipment.id ? response.data.equipment : item,
                        ),
                    },
                };
            });
            void equipmentChanged(queryClient);
        },
    });

    const updateEquipment = (equipmentData: { id: string | number } & UpdateEquipmentRequest) => {
        if (inFlightRef.current) return inFlightRef.current;
        const promise = mutation.mutateAsync(equipmentData);
        inFlightRef.current = promise;
        promise.then(() => {
            if (inFlightRef.current === promise) inFlightRef.current = null;
        }, () => {
            if (inFlightRef.current === promise) inFlightRef.current = null;
        });
        return promise;
    };

    return { ...mutation, updateEquipment };
};

export const useDeleteEquipmentMutation = () => {
    const queryClient = useQueryClient();
    const inFlightRef = useRef<Promise<DeleteEquipmentResponse> | null>(null);

    const mutation = useMutation({
        mutationFn: async (id: string | number): Promise<DeleteEquipmentResponse> => {
            const response = await apiRequest(
                `/equipment/${encodeURIComponent(id)}`,
                { method: 'DELETE' },
            );
            if (!isApiRecord(response) || response.success !== true) {
                throw new ApiResponseEnvelopeError(`/equipment/${id}`, 'delete response was unsuccessful.');
            }
            return {
                success: true,
                message: typeof response.message === 'string' ? response.message : '',
                data: null,
            };
        },
        onSuccess: (_response, id) => {
            queryClient.setQueryData<EquipmentListResponse>(equipmentKeys.list(), (current) => {
                if (!current) return current;
                return {
                    ...current,
                    data: {
                        equipment: current.data.equipment.filter((item) => item.id !== id),
                    },
                };
            });
            void equipmentChanged(queryClient);
        },
    });

    const deleteEquipment = (id: string | number) => {
        if (inFlightRef.current) return inFlightRef.current;
        const promise = mutation.mutateAsync(id);
        inFlightRef.current = promise;
        promise.then(() => {
            if (inFlightRef.current === promise) inFlightRef.current = null;
        }, () => {
            if (inFlightRef.current === promise) inFlightRef.current = null;
        });
        return promise;
    };

    return { ...mutation, deleteEquipment };
};
