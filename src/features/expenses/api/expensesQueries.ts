import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { apiRequest } from '@/shared/api/httpClient';
import { queryKeys } from '@/shared/api/queryKeys';
import { normalizeExpenseListParams, type ExpenseListParams } from '@/features/expenses/utils/params';
import { expenseChanged } from '@/shared/api/invalidation';
import { isRealCalendarDate, isValidMonth } from '@/shared/utils/date';
import { decimalStringToMinorUnits, minorUnitsToDecimal, sumMinorUnits } from '@/shared/utils/money';
import {
    ApiResponseEnvelopeError,
    isApiRecord,
    unwrapApiEnvelope,
} from '@/shared/api/responseEnvelope';
import { EXPENSE_CATEGORIES, type Expense } from '@/features/expenses/types';
import type {
    CreateExpenseInput,
    CreateExpenseResponse,
    ExpenseListResponse,
    MonthlyExpenseSummaryResponse,
} from '@/features/expenses/types';

export const expenseKeys = {
    all: queryKeys.expenses,
    list: (params: ExpenseListParams = {}) => {
        const normalized = normalizeExpenseListParams(params as unknown as Record<string, unknown>);
        return (Object.keys(normalized).length
            ? [...queryKeys.expenses, 'list', normalized]
            : [...queryKeys.expenses, 'list']) as readonly unknown[];
    },
    monthlySummary: (month: string) => [
        ...queryKeys.expenses,
        'monthly-summary',
        { month },
    ] as const,
};

export class SummaryConcurrencyLimiter {
    private inFlight = 0;
    private readonly queue: Array<() => void> = [];

    constructor(private readonly limit = 4) {}

    run<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
        if (signal?.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));

        return new Promise<T>((resolve, reject) => {
            const start = () => {
                if (signal?.aborted) {
                    reject(new DOMException('Aborted', 'AbortError'));
                    return;
                }
                this.inFlight += 1;
                task()
                    .then(resolve, reject)
                    .finally(() => {
                        this.inFlight -= 1;
                        const next = this.queue.shift();
                        if (next) next();
                    });
            };

            if (this.inFlight < this.limit) start();
            else this.queue.push(start);

            signal?.addEventListener('abort', () => {
                const queuedIndex = this.queue.indexOf(start);
                if (queuedIndex >= 0) this.queue.splice(queuedIndex, 1);
            }, { once: true });
        });
    }
}

export const summaryConcurrency = new SummaryConcurrencyLimiter(4);

function parseMonthlyExpenseSummary(
    data: unknown,
    expectedMonth: string,
): MonthlyExpenseSummaryResponse {
    const endpoint = '/expenses/monthly-summary';
    if (!isApiRecord(data)) {
        throw new ApiResponseEnvelopeError(endpoint, 'data must be an object.');
    }
    if (typeof data.month !== 'string' || !isValidMonth(data.month) || data.month !== expectedMonth) {
        throw new ApiResponseEnvelopeError(endpoint, `data.month must equal ${expectedMonth}.`);
    }
    if (typeof data.total_expenses !== 'number' || !Number.isFinite(data.total_expenses) || data.total_expenses < 0) {
        throw new ApiResponseEnvelopeError(endpoint, 'data.total_expenses must be a non-negative number.');
    }
    if (!Array.isArray(data.categories)) {
        throw new ApiResponseEnvelopeError(endpoint, 'data.categories must be an array.');
    }

    const categories: Record<string, string> = {};
    for (const [index, entry] of data.categories.entries()) {
        if (
            !isApiRecord(entry)
            || typeof entry.category !== 'string'
            || entry.category.trim() === ''
            || typeof entry.total !== 'string'
            || decimalStringToMinorUnits(entry.total) === null
        ) {
            throw new ApiResponseEnvelopeError(endpoint, `data.categories[${index}] has invalid category or total fields.`);
        }
        const sum = sumMinorUnits([categories[entry.category] ?? '0.00', entry.total]);
        if (sum === null) {
            throw new ApiResponseEnvelopeError(endpoint, `data.categories[${index}].total is invalid.`);
        }
        categories[entry.category] = minorUnitsToDecimal(sum);
    }

    return {
        month: data.month,
        total_expenses: data.total_expenses,
        categories,
    };
}

function parseExpense(data: unknown, index: number): Expense {
    const endpoint = '/expenses';
    if (!isApiRecord(data)) {
        throw new ApiResponseEnvelopeError(endpoint, `data[${index}] must be an object.`);
    }
    const { id, gym_id: gymId, category, amount, expense_date: expenseDate, notes, created_at: createdAt, updated_at: updatedAt } = data;
    const validId = typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id));
    const validGymId = typeof gymId === 'string' || (typeof gymId === 'number' && Number.isFinite(gymId));
    const validCategory = EXPENSE_CATEGORIES.find((candidate) => candidate === category);
    if (
        !validId
        || !validGymId
        || !validCategory
        || typeof amount !== 'string'
        || decimalStringToMinorUnits(amount) === null
        || !isRealCalendarDate(expenseDate)
        || (notes !== null && typeof notes !== 'string')
        || typeof createdAt !== 'string'
        || typeof updatedAt !== 'string'
    ) {
        throw new ApiResponseEnvelopeError(endpoint, `data[${index}] has missing or invalid expense fields.`);
    }
    return {
        id,
        gym_id: gymId,
        category: validCategory,
        amount,
        expense_date: expenseDate,
        notes: typeof notes === 'string' ? notes : null,
        created_at: createdAt,
        updated_at: updatedAt,
    };
}

function parseExpenseList(
    data: unknown,
    envelope: Readonly<Record<string, unknown>>,
): ExpenseListResponse {
    const endpoint = '/expenses';
    if (!Array.isArray(data)) {
        throw new ApiResponseEnvelopeError(endpoint, 'data must be an expense array.');
    }
    if (!isApiRecord(envelope.links)) {
        throw new ApiResponseEnvelopeError(endpoint, 'links must be an object.');
    }
    const links: Record<string, string | null> = {};
    for (const [key, value] of Object.entries(envelope.links)) {
        if (value !== null && typeof value !== 'string') {
            throw new ApiResponseEnvelopeError(endpoint, `links.${key} must be a string or null.`);
        }
        links[key] = typeof value === 'string' ? value : null;
    }
    if (!isApiRecord(envelope.meta)) {
        throw new ApiResponseEnvelopeError(endpoint, 'meta must be an object.');
    }
    const readMetaCount = (field: string) => {
        const value = envelope.meta[field];
        if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
            throw new ApiResponseEnvelopeError(endpoint, `meta.${field} must be a non-negative integer.`);
        }
        return value;
    };

    return {
        data: data.map(parseExpense),
        links,
        meta: {
            ...envelope.meta,
            current_page: readMetaCount('current_page'),
            last_page: readMetaCount('last_page'),
            per_page: readMetaCount('per_page'),
            total: readMetaCount('total'),
        },
    };
}

export const monthlySummaryQueryOptions = (
    month: string,
    options: { enabled?: boolean } = {},
) => ({
    queryKey: expenseKeys.monthlySummary(month),
    queryFn: async ({ signal }: { signal: AbortSignal }) => unwrapApiEnvelope(
        await summaryConcurrency.run(
            () => apiRequest('/expenses/monthly-summary', { params: { month }, signal }),
            signal,
        ),
        '/expenses/monthly-summary',
        (data) => parseMonthlyExpenseSummary(data, month),
    ),
    staleTime: Infinity,
    gcTime: 2 * 60 * 60 * 1000,
    // refetchOnMount stays true so invalidated inactive entries refetch when mounted.
    refetchOnMount: true,
    retry: false,
    enabled: options.enabled,
});

export const expenseListQueryOptions = (
    rawParams: ExpenseListParams,
    options: { enabled?: boolean } = {},
) => {
    const params = normalizeExpenseListParams(rawParams as unknown as Record<string, unknown>);
    return {
        queryKey: expenseKeys.list(params),
        queryFn: async ({ signal }: { signal: AbortSignal }) => unwrapApiEnvelope(
            await apiRequest('/expenses', { params, signal }),
            '/expenses',
            parseExpenseList,
        ),
        placeholderData: keepPreviousData,
        staleTime: Infinity,
        gcTime: 30 * 60 * 1000,
        refetchOnMount: true,
        enabled: options.enabled,
    };
};

export const useMonthlySummaryQuery = (
    month: string,
    options: { enabled?: boolean } = {},
) => useQuery(monthlySummaryQueryOptions(month, options));

export const useExpensesQuery = (
    rawParams: ExpenseListParams = {},
    options: { enabled?: boolean } = {},
) => useQuery(expenseListQueryOptions(rawParams, options));

// Reactive cache-only reader: enabled:false means it never starts a request.
export const useMonthlySummaryCacheQuery = (month: string) =>
    useMonthlySummaryQuery(month, { enabled: true });

export const useCreateExpenseMutation = () => {
    const queryClient = useQueryClient();
    const inFlightRef = useRef<Promise<CreateExpenseResponse> | null>(null);

    const mutation = useMutation({
        mutationFn: (expenseData: CreateExpenseInput) => apiRequest('/expenses', {
            method: 'POST',
            body: expenseData,
        }),
        onSuccess: async (response: CreateExpenseResponse, variables: CreateExpenseInput) => {
            const responseDate = response?.data?.expense_date;
            const expenseDate = isRealCalendarDate(responseDate)
                ? responseDate
                : variables.expense_date;
            await expenseChanged(
                queryClient,
                isRealCalendarDate(expenseDate) ? { from: expenseDate } : undefined,
            );
        },
    });

    const createExpense = (expenseData: CreateExpenseInput) => {
        if (inFlightRef.current) return inFlightRef.current;
        const promise = mutation.mutateAsync(expenseData) as Promise<CreateExpenseResponse>;
        inFlightRef.current = promise;
        promise.then(() => {
            if (inFlightRef.current === promise) inFlightRef.current = null;
        }, () => {
            if (inFlightRef.current === promise) inFlightRef.current = null;
        });
        return promise;
    };

    return { ...mutation, createExpense };
};
