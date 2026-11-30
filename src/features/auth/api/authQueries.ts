import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api/httpClient';

type LoginCredentials = {
    email?: string;
    phone?: string;
    password: string;
};

export const useLoginMutation = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (credentials: LoginCredentials) => apiRequest('/auth/login', {
            method: 'POST',
            body: credentials,
        }),
        onSuccess: () => queryClient.removeQueries(),
    });
};
