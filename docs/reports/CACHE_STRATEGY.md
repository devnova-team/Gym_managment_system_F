# Financial Reports — Cache Strategy & Mutation Consistency

## 1. Existing Query Keys Reused

1. **Primary Financial Summary Key (Reports-owned):**
   - `reportKeys.financialSummary({ from, to })` → `['reports', 'financial-summary', { from, to }]`
   - Shared with `src/features/dashboard/api/dashboardQueries.ts`.
   - When an Owner opens `/dashboard` first (which fetches the current Cairo month) and then navigates to `/reports` (defaulting to the current Cairo month), **0 network requests** are fired—data is served immediately from cache.
2. **Monthly Expense Category Key (Expenses-owned):**
   - `expenseKeys.monthlySummary(month)` → `['expenses', 'monthly-summary', { month }]`
   - Shared with `src/features/expenses/api/expensesQueries.ts`.
   - Reused when displaying ranked expense categories for a calendar month.

**No duplicate query keys** will be introduced for the same server resource.

---

## 2. Cache Freshness & Lifecycle Configuration

| Query | `staleTime` | `gcTime` | `refetchOnMount` | `refetchOnWindowFocus` | `refetchOnReconnect` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `reportKeys.financialSummary({ from, to })` | `Infinity` | `2 * 60 * 60 * 1000` (2h) | `true` (only refetches if invalidated/stale) | `false` (global default) | `true` (global default) |
| `expenseKeys.monthlySummary(month)` | `Infinity` | `2 * 60 * 60 * 1000` (2h) | `true` (only refetches if invalidated/stale) | `false` | `true` |

### Why `staleTime: Infinity` Works Safely Here
- Historical financial periods (closed past months/quarters/years) rarely change unless a backdated expense/sale/subscription is recorded.
- Current-period data changes **only** through known mutations (`expenseChanged`, `saleChanged`, `subscriptionChanged`), which explicitly refresh overlapping cached ranges.
- Setting `staleTime: Infinity` guarantees **Fetch Once, Cache It, Reuse Until Invalidated** across `/dashboard`, `/reports`, and `/expenses`.

---

## 3. Mutation-to-Query Invalidation Mapping

All financial invalidation is centralized in `src/shared/api/invalidation.ts`:

| Mutation | Event Handler | Affected Financial Queries | Invalidation / Refresh Mechanism |
| :--- | :--- | :--- | :--- |
| `POST /api/expenses` | `expenseChanged(queryClient, { from: expense_date })` | Overlapping `['reports', 'financial-summary', { from, to }]` + matching `['expenses', 'monthly-summary', { month }]` | `refreshCachedFinancialRanges` finds **only already-cached** `financial-summary` entries whose `{ from, to }` overlaps `expense_date` and calls `query.fetch()`. Uncached periods are untouched. |
| `POST /api/store/sales` | `saleChanged(queryClient, { from: sale_date })` | Overlapping `['reports', 'financial-summary', { from, to }]` | `refreshCachedFinancialRanges` refetches only already-cached overlapping ranges. |
| `POST /api/subscriptions` & `POST /api/subscriptions/renew` | `subscriptionChanged(queryClient, affected)` | Overlapping `['reports', 'financial-summary', { from, to }]` | `refreshCachedFinancialRanges` refetches only already-cached overlapping ranges. |

### Important Gap Observed During Analysis
- If a mutation in `subscriptionsQueries.ts` or `storeQueries.ts` does not have a valid `affected` date range (i.e., `affected` is `undefined`), `refreshCachedFinancialRanges` returns early without refreshing cached financial summaries. We should verify during Phase B that `subscriptionChanged` and `saleChanged` always pass the Cairo date (`todayInCairo()` fallback if backend response omits a date) so active/cached reports never stay stale after a sale or subscription. *(Requires your approval before modifying `subscriptionsQueries.ts` or `storeQueries.ts`.)*

---

## 4. Preventing Unnecessary Requests

1. **No Prefetching Unselected Periods:** Do not fetch Quarterly, Yearly, or Previous-Period data unless the user explicitly selects them (or unless a comparison policy is explicitly approved).
2. **Client-Side Statement Pagination / Sorting:** The financial statement table rows are derived from the single cached `financial-summary` response (and optional cached `monthly-summary` categories); paging or filtering the table triggers **0** network requests.
3. **Explicit Custom Range Confirmation:** Custom date range changes only trigger `useFinancialSummaryQuery` once both `from` and `to` are valid calendar dates with `from <= to`.
4. **AbortSignal Forwarding:** Rapidly switching periods cancels any in-flight `GET /api/reports/financial-summary` request via `signal`.
