# Financial Reports — Case Study & Dependency Analysis

## 1. Business Understanding & Feature Scope

The **Financial Reports** feature (`src/features/reports`) provides gym **Owners** with an authoritative, text-first financial statement for any selected reporting period (`from` → `to` in `Africa/Cairo` calendar dates).

### Core Objectives
- Present **Subscription Revenue**, **Store Sales Revenue**, **Total Revenue**, **Total Operating Expenses**, and **Net Profit** using the Backend as the Single Source of Truth.
- Support standard reporting periods (**Monthly**, **Quarterly**, **Half-Yearly**, **Yearly**, **Custom Range**) and historical period selection.
- Preserve Custom Range dates (`period=custom&from=YYYY-MM-DD&to=YYYY-MM-DD`) in the URL so a report can be refreshed or shared.
- Export the current financial statement as a language-specific PDF (Arabic or English), with no CSV export in the Reports feature.
- Replace decorative charts (`FinancialTrendChart`, `RevenueStreamsChart`, `ExpensesBreakdownChart`) and mock data (`mockFinancialData.ts`) with clear KPI cards, structured financial summary tables, ranked expense category breakdowns (when supported by backend contracts), and strictly data-backed contextual insights.
- Enforce **Owner-only** access in both UI (`RoleGuard`) and BFF (`requireRole(['owner'])`).

---

## 2. Relevant Feature Dependencies & Data Ownership

| Feature | Data Owned | Impact on Financial Reports | Reused Assets |
| :--- | :--- | :--- | :--- |
| **Reports** (`src/features/reports`) | `GET /api/reports/financial-summary?from&to` (`reportKeys.financialSummary`) | Primary owner of financial aggregates (`subscription_revenue`, `store_revenue`, `total_revenue`, `total_expenses`, `net_profit`). | `financialSummaryQueryOptions`, `useFinancialSummaryQuery`, `reportKeys` |
| **Dashboard** (`src/features/dashboard`) | `GET /api/dashboard/stats` | Consumer of `financialSummaryQueryOptions` for the current Cairo month (`dashboardFinancialSummaryQueryOptions`). Pre-populates the `['reports', 'financial-summary', { from, to }]` cache on dashboard load. | `financialPeriods.ts` date helpers (`normalizeFinancialDateRange`, `getFinancialPeriodRange`) |
| **Expenses** (`src/features/expenses`) | `GET /api/expenses`, `GET /api/expenses/monthly-summary?month=YYYY-MM` | Creating an expense (`POST /api/expenses`) alters `total_expenses` and `net_profit`. Also owns per-category totals (`rent`, `salaries`, `bills`, `maintenance`, `other`) for calendar months. | `monthlySummaryQueryOptions`, `expenseKeys.monthlySummary`, `SummaryConcurrencyLimiter` |
| **Subscriptions** (`src/features/subscriptions`) | `GET /api/subscriptions`, `POST /api/subscriptions`, `POST /api/subscriptions/renew` | Paid subscriptions (`payment_status = paid`) contribute to `subscription_revenue` based on `amount_paid` and `paid_at` (evaluated in `Africa/Cairo`). | `subscriptionChanged` in `src/shared/api/invalidation.ts` |
| **Store** (`src/features/store`) | `GET /api/store/products`, `POST /api/store/sales` | Recording a sale (`POST /api/store/sales`) contributes to `store_revenue` based on `total_amount` and `sale_date`. | `saleChanged` in `src/shared/api/invalidation.ts` |
| **Auth / Shared** (`src/shared/auth`, `src/shared/utils`) | Session & role (`owner` vs `receptionist` vs `trainer`), date/money utilities | Enforces `owner`-only access; provides exact integer minor-unit math (`BigInt`) and `Africa/Cairo` calendar helpers. | `RoleGuard`, `money.ts`, `date.ts`, `invalidation.ts`, `responseEnvelope.ts` |

---

## 3. API Contract Analysis

### 3.1 `GET /api/reports/financial-summary`
- **BFF Route:** `src/app/api/reports/financial-summary/route.ts`
  - Enforces `requireRole(['owner'])` (returns `403` for non-owners).
  - Validates single `from` and `to` query params (`YYYY-MM-DD` real calendar dates, `from <= to`).
  - Forwards only `from` and `to` to upstream `/reports/financial-summary` with `noStore: true`.
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Financial summary retrieved successfully.",
    "data": {
      "from": "2026-10-25",
      "to": "2026-10-29",
      "subscription_revenue": "900.00",
      "store_revenue": "200.00",
      "total_revenue": "1100.00",
      "total_expenses": "150.00",
      "net_profit": "950.00"
    }
  }
  ```
- **Error Responses:** `401 Unauthorized`, `403 Forbidden`, `422 Unprocessable Content` (invalid date range).

### 3.2 `GET /api/expenses/monthly-summary` (Existing Cross-Feature Contract)
- **BFF Route:** `src/app/api/expenses/monthly-summary/route.ts` (Owner-only).
- **Query Param:** `month=YYYY-MM` (required).
- **Success Response (`200 OK`):** `{ month, total_expenses, categories: [{ category, total }] }` (parsed into `Record<string, string>` by `expensesQueries.ts`).
- **Limitation:** Scoped strictly to a single calendar month (`YYYY-MM`). Does not accept arbitrary `from`/`to` ranges.

---

## 4. Business Rules Analysis

1. **Revenue Calculation (Backend SSOT):**
   - `subscription_revenue`: Sum of `amount_paid` for subscriptions with `payment_status = paid` whose `paid_at` falls within `[from, to]` in `Africa/Cairo` timezone.
   - `store_revenue`: Sum of `total_amount` for store sales whose `sale_date` falls within `[from, to]`.
   - `total_revenue`: `subscription_revenue + store_revenue`.
2. **Expense & Net Profit Calculation (Backend SSOT):**
   - `total_expenses`: Sum of `amount` for expenses whose `expense_date` falls within `[from, to]`.
   - `net_profit`: `total_revenue - total_expenses`. Can be **negative** when expenses exceed revenue.
3. **Monetary Precision & Currency:**
   - All backend amounts are decimal strings with 2 decimal places (EGP).
   - Frontend must use `decimalStringToMinorUnits` / `minorUnitsToDecimal` (`BigInt` minor units) and `formatEgpMoney` from `src/shared/utils/money.ts` — never floating-point arithmetic.
4. **Empty Period Handling:**
   - An empty reporting period returns `"0.00"` for all monetary fields (not a 404 or null).
5. **Timezone Handling:**
   - All period presets (`This Month`, `Last Month`, `Current Quarter`, etc.) must compute `from`/`to` boundaries using `Africa/Cairo` (`src/shared/utils/date.ts`).
6. **Custom Range URL Contract:**
   - A custom range is valid only when both dates are real `YYYY-MM-DD` calendar dates and `from <= to`.
   - Applying a valid range writes `period=custom`, `from`, and `to` to the Reports URL.
   - Presets remove `from` and `to` so preset periods remain independent from the previous custom selection.
   - Invalid or incomplete URL values fall back to the default Cairo month; they are never forwarded to the financial-summary endpoint.
7. **PDF Export Rules:**
   - The user chooses Arabic or English from the `Download PDF` menu.
   - PDF content is based only on the already-loaded, validated financial summary and its cached previous-period comparison.
   - Arabic exports use RTL layout and Arabic money formatting; English exports use LTR layout.
   - Export does not call `/api/reports/financial-summary` again and does not change query-cache data.
   - CSV export is intentionally not part of the Reports feature contract.
8. **Gaps / Items Requiring Owner Decision:**
   - **Period Comparison (`vs previous period`):** Not returned by `/reports/financial-summary`. Either read **cache-only** if the previous period is already cached, or fetch it on demand (1 extra request per uncached period).
   - **Expense Category Breakdown:** `/expenses/monthly-summary` only supports `YYYY-MM`. Available natively for Monthly periods; for Quarterly/Half-Yearly/Yearly/Custom, either omit or show only if all constituent months are already cached.
   - **Profit Margin %:** Not returned by backend; can be safely derived from `net_profit` and `total_revenue` minor units when `total_revenue > 0`, or omitted.

---

## 5. Data Flow

```
User selects Period (Monthly / Quarterly / Half-Yearly / Yearly / Custom)
  │
  ├──► Custom range is confirmed
  │       └──► URL stores period=custom&from&to
  │
  ▼
Pure Period Resolver (Cairo TZ) ──► { from, to, month? }
  │
  ├──► useFinancialSummaryQuery({ from, to })
  │       ├── Cache HIT (Dashboard or prior visit) ──► Instant render (0 requests)
  │       └── Cache MISS ──► GET /api/reports/financial-summary?from&to
  │
  └──► (Monthly only, if approved) useMonthlySummaryQuery(month)
          ├── Cache HIT (Expenses page) ──► Instant render (0 requests)
          └── Cache MISS ──► GET /api/expenses/monthly-summary?month

User chooses PDF language (Arabic / English)
  │
  ▼
Use cached current/previous summary ──► Render RTL/LTR export template ──► Download PDF
```

---

## 6. Technical Decisions & Identified Risks

- **Reuse `financialSummaryQueryOptions`:** Already implemented in `src/features/reports/api/reportsQueries.ts` and shared with Dashboard. No duplicate query key or fetcher will be created.
- **Keep `src/shared/api/invalidation.ts` as the central invalidation hub:** `expenseChanged`, `saleChanged`, and `subscriptionChanged` already refresh overlapping cached `['reports', 'financial-summary', ...]` entries.
- **Risk 1 — Custom Range Abuse / Rapid Clicking:** Selecting custom dates without an explicit "Apply" button or debouncing could trigger unnecessary requests on intermediate date picks. Mitigation: Require valid `from <= to` and apply on explicit range confirmation (or complete range selection).
- **Risk 2 — Floating-Point Drift in Derived Ratios:** If Profit Margin or Percentage Shares are calculated using `Number()`, precision issues can occur on edge values. Mitigation: Use `BigInt` minor units from `money.ts` for all arithmetic.
- **Risk 3 — `expenses/monthly-summary` Fan-out:** Never loop over 3–12 months to fetch uncached `monthly-summary` entries for Quarterly/Yearly views.
- **Risk 4 — PDF Rendering & Arabic Text:** Browser canvas rendering can produce layout issues if fonts or RTL styles are incomplete. Mitigation: render a standalone fixed-width RTL/LTR template and format money through `formatEgpMoney` before downloading.
- **Risk 5 — PDF Export State:** Export remains disabled until a non-empty summary is available, preventing empty or stale downloads.
