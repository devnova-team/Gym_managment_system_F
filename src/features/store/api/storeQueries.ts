import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';
import { saleChanged, storeProductChanged } from '@/shared/api/invalidation';
import { isRealCalendarDate } from '@/shared/utils/date';

const readSaleDate = (value: unknown) => {
    if (typeof value !== 'object' || value === null) return undefined;
    const record = value as Record<string, unknown>;
    const data = typeof record.data === 'object' && record.data !== null
        ? record.data as Record<string, unknown>
        : undefined;
    const sale = typeof data?.sale === 'object' && data.sale !== null
        ? data.sale as Record<string, unknown>
        : undefined;
    const date = data?.sale_date ?? sale?.sale_date ?? record.sale_date;
    return isRealCalendarDate(date) ? date : undefined;
};

export const storeKeys = {
    all: queryKeys.store,
    products: () => [...queryKeys.store, 'products'] as const,
};

export const useStoreProductsQuery = () => useQuery({
    queryKey: storeKeys.products(),
    queryFn: ({ signal }) => apiRequest('/store/products', { signal }),
});

export const useCreateStoreProductMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (productData: Record<string, unknown>) => apiRequest(
            '/store/products',
            { method: 'POST', body: productData },
        ),
        onSuccess: () => storeProductChanged(queryClient),
    });
};

export const useCreateStoreSaleMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (saleData: Record<string, unknown>) => apiRequest(
            '/store/sales',
            { method: 'POST', body: saleData },
        ),
        onSuccess: (response, saleData) => {
            const saleDate = readSaleDate(response) ?? readSaleDate(saleData);
            return saleChanged(queryClient, saleDate ? { from: saleDate } : undefined);
        },
    });
};
