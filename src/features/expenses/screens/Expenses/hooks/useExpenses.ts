import { useCallback, useEffect } from 'react';
import { useDisclosure } from '@mantine/hooks';
import { useQueries } from '@tanstack/react-query';
import { useSearchParams } from '@/shared/hooks/useSearchParams';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import {
    monthlySummaryQueryOptions,
    useExpensesQuery,
} from '@/features/expenses/api/expensesQueries';
import { normalizeExpensePeriod, normalizeExpenseListParams, type ExpenseListParams } from '@/features/expenses/utils/params';
import { resolveExpensePeriod } from '@/features/expenses/utils/period';
import { currentMonthInCairo, isRealCalendarDate } from '@/shared/utils/date';
import { EXPENSE_CATEGORIES, type ExpenseCategory, type MonthlyExpenseSummaryResponse } from '@/features/expenses/types';
import {
    decimalStringToMinorUnits,
    minorUnitsToDecimal,
    sumMinorUnits,
} from '@/shared/utils/money';
import { rankCategoryTotals } from '@/features/expenses/utils/categoryMoney';

export const useExpenses = () => {
    const [searchParams, setSearchParams] = useSearchParams() as [
        URLSearchParams,
        (
            nextInit: URLSearchParams | ((previous: URLSearchParams) => URLSearchParams),
            options?: { replace?: boolean },
        ) => void,
    ];
    const { isOwner } = usePermissions();
    const [isAddModalOpen, { open: openAddModal, close: closeAddModal }] = useDisclosure(false);

    const period = normalizeExpensePeriod({
        period: searchParams.get('period'),
        year: searchParams.get('year'),
        value: searchParams.get('value'),
    });
    const categoryValue = searchParams.get('category')?.trim();
    const category = EXPENSE_CATEGORIES.includes(categoryValue as ExpenseCategory)
        ? categoryValue as ExpenseCategory
        : undefined;
    const rawPage = searchParams.get('page');
    const page = /^\d+$/.test(rawPage ?? '') && Number(rawPage) > 0
        ? Number(rawPage)
        : 1;
    const resolved = resolveExpensePeriod(period);

    const setUrl = useCallback((updates: Record<string, string | undefined>) => {
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            for (const [key, value] of Object.entries(updates)) {
                if (value) next.set(key, value);
                else next.delete(key);
            }
            return next;
        }, { replace: true });
    }, [setSearchParams]);

    const setPeriodType = useCallback((type: 'month' | 'quarter' | 'half' | 'year') => {
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            next.set('period', type);
            next.delete('page');
            if (type === 'year') next.delete('value');
            else if (!next.get('value')) {
                next.set('value', String(period.value ?? Number(currentMonthInCairo().slice(5, 7))));
            }
            return next;
        }, { replace: true });
    }, [period.value, setSearchParams]);

    const setPeriodYear = useCallback((year: number) => {
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            next.set('year', String(year));
            next.delete('page');
            return next;
        }, { replace: true });
    }, [setSearchParams]);

    const setPeriodValue = useCallback((value: number) => {
        setUrl({ value: String(value) });
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            next.delete('page');
            return next;
        }, { replace: true });
    }, [setSearchParams, setUrl]);

    const setSelectedCategory = useCallback((value: string) => {
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            next.delete('page');
            if (EXPENSE_CATEGORIES.includes(value as ExpenseCategory)) next.set('category', value);
            else next.delete('category');
            return next;
        }, { replace: true });
    }, [setSearchParams]);

    const setPage = useCallback((value: number) => {
        setUrl({ page: value > 1 ? String(value) : undefined });
    }, [setUrl]);

    const listParams: ExpenseListParams = normalizeExpenseListParams({
        category,
        from: resolved.from,
        to: resolved.to,
        page,
    });
    const listQuery = useExpensesQuery(listParams, { enabled: isOwner });
    const listMeta = listQuery.data?.meta;

    const currentMonth = currentMonthInCairo();
    const requiredMonths = resolved.months.filter((month) => month <= currentMonth);
    const futureMonths = resolved.months.filter((month) => month > currentMonth);

    const firstFutureMonth = futureMonths[0];
    const futureProbeParams: ExpenseListParams = firstFutureMonth
        ? normalizeExpenseListParams({
            from: `${firstFutureMonth}-01`,
            to: resolved.to,
            page: 1,
        })
        : normalizeExpenseListParams({ from: resolved.from, to: resolved.to, page: 1 });
    const futureProbe = useExpensesQuery(futureProbeParams, {
        enabled: isOwner && futureMonths.length > 0,
    });
    const futureData = futureProbe.data?.meta?.total ?? 0;

    const summaryMonths = futureMonths.length > 0
        ? futureData > 0
            ? [...requiredMonths, ...futureMonths]
            : requiredMonths
        : requiredMonths;

    const summaryQueries = useQueries({
        queries: summaryMonths.map((month) => monthlySummaryQueryOptions(month, { enabled: isOwner })),
    });

    const summaries = summaryQueries.map((query, index) => ({
        month: summaryMonths[index],
        data: query.data as MonthlyExpenseSummaryResponse | undefined,
        isLoading: query.isPending,
        isError: query.isError,
        refetch: query.refetch,
    }));
    const summaryLoading = summaries.some((summary) => summary.isLoading);
    const summaryError = summaries.some((summary) => summary.isError);
    const summaryInvalid = summaries.some((summary) => {
        if (!summary.data) return false;
        return Object.entries(summary.data.categories ?? {}).some(([, value]) =>
            decimalStringToMinorUnits(value) === null,
        );
    });

    const categoryTotals: Record<string, string> = Object.fromEntries(EXPENSE_CATEGORIES.map((key) => [key, '0.00']));
    for (const summary of summaries) {
        if (!summary.data) continue;
        for (const [runtimeCategory, value] of Object.entries(summary.data.categories ?? {})) {
            if (typeof value !== 'string') continue;
            const categoryKey = EXPENSE_CATEGORIES.includes(runtimeCategory as ExpenseCategory)
                ? runtimeCategory as ExpenseCategory
                : 'other';
            const sum = sumMinorUnits([categoryTotals[categoryKey], value]);
            if (sum !== null) categoryTotals[categoryKey] = minorUnitsToDecimal(sum);
        }
    }

    const ranked = rankCategoryTotals(categoryTotals);
    const topCategory = ranked.find((item) => item.minor > globalThis.BigInt(0)) ?? ranked[ranked.length - 1];
    const totalMinor = sumMinorUnits(Object.values(categoryTotals));

    const dataComplete = !summaryLoading
        && !summaryError
        && !summaryInvalid
        && summaries.length > 0
        && summaries.every((summary) => Boolean(summary.data));
    const stats = dataComplete ? {
        totalMinor,
        topCategory: topCategory?.category ?? 'other',
        topCategoryMinor: topCategory?.minor ?? globalThis.BigInt(0),
        categoryBreakdown: categoryTotals,
    } : null;

    useEffect(() => {
        if (!listMeta?.last_page) return;
        if (page > listMeta.last_page) setPage(listMeta.last_page || 1);
    }, [listMeta?.last_page, page, setPage]);

    const clearFilters = useCallback(() => {
        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            next.delete('category');
            next.delete('page');
            return next;
        }, { replace: true });
    }, [setSearchParams]);

    const refetch = useCallback(async () => {
        await Promise.all([
            listQuery.refetch(),
            futureProbe.refetch(),
            ...summaryQueries.map((query) => query.refetch()),
        ]);
    }, [futureProbe, listQuery, summaryQueries]);

    return {
        period,
        resolved,
        category,
        page,
        setPeriodType,
        setPeriodYear,
        setPeriodValue,
        setSelectedCategory,
        setPage,
        clearFilters,
        expenses: listQuery.data?.data ?? [],
        totalCount: listMeta?.total ?? 0,
        totalPages: listMeta?.last_page ?? 1,
        pageSize: listMeta?.per_page ?? 15,
        listLoading: listQuery.isPending,
        listFetching: listQuery.isFetching,
        listError: listQuery.isError,
        refetchList: listQuery.refetch,
        summaryLoading,
        summaryError: summaryError || summaryInvalid,
        summaryIncomplete: summaryError || summaryInvalid,
        stats,
        categoryTotals,
        refetch,
        refetchSummaries: () => Promise.all(summaries.filter((summary) =>
            summary.isError,
        ).map((summary) => summary.refetch())),
        isEmpty: !listQuery.isPending && !listQuery.isError && (listQuery.data?.data?.length ?? 0) === 0,
        isAddModalOpen,
        openAddModal,
        closeAddModal,
        handleOpenAddModal: openAddModal,
        handleCloseModal: closeAddModal,
        isOwner,
        isRealCalendarDate,
    };
};

export default useExpenses;
