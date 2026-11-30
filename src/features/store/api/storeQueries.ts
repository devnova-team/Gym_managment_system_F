import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';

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
        onSuccess: () => queryClient.invalidateQueries({ queryKey: storeKeys.all }),
    });
};

export const useCreateStoreSaleMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (saleData: Record<string, unknown>) => apiRequest(
            '/store/sales',
            { method: 'POST', body: saleData },
        ),
        onSuccess: () => Promise.all([
            queryClient.invalidateQueries({ queryKey: storeKeys.all }),
            queryClient.invalidateQueries({ queryKey: queryKeys.reports }),
            queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
        ]),
    });
};
