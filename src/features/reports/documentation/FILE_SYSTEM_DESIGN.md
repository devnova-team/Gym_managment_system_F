# Financial Reports — File System & Architecture Design

## 1. Proposed Folder Structure

Inside `src/features/reports/`:

```text
src/features/reports/
├── api/
│   └── reportsQueries.ts                 # Existing: reportKeys, financialSummaryQueryOptions, useFinancialSummaryQuery
├── domain/
│   ├── financialPeriods.ts               # Pure Cairo-TZ period resolvers (monthly, quarterly, half-yearly, yearly, custom)
│   └── financialCalculations.ts          # Pure BigInt minor-unit helpers (shares, ratios, cache-only comparison deltas)
├── documentation/
│   ├── CASE_STUDY.md
│   ├── FILE_SYSTEM_DESIGN.md
│   └── CACHE_STRATEGY.md
├── pages/
│   └── ReportsPage.tsx                   # Existing route entry point
├── screens/
│   └── Reports/
│       ├── index.tsx                     # Orchestrator screen (loading, error, empty, content states)
│       ├── hooks/
│       │   └── useFinancialReport.ts     # URL-synced period state + query wiring + Arabic/English PDF export
│       ├── components/
│       │   ├── ReportsHeader.tsx         # Title, period badge, PDF language menu
│       │   ├── PeriodSelector.tsx        # Monthly / Quarterly / Half-Yearly / Yearly / Custom + historical picker
│       │   ├── FinancialKPICards.tsx     # Text-first KPI summary cards (Total Revenue, Expenses, Net Profit, etc.)
│       │   ├── FinancialInsights.tsx     # Data-backed textual insights (revenue mix, net profit status, top expense)
│       │   ├── ExpenseCategoriesList.tsx # Ranked expense categories list (reusing cached monthly-summary when applicable)
│       │   ├── FinancialEmptyState.tsx   # Clean empty period state
│       │   └── FinancialSkeleton.tsx     # Loading skeleton
│       ├── table/
│       │   ├── index.tsx                 # Structured Financial Statement & Breakdown Table
│       │   └── ReportRow.tsx             # Single statement row
│       └── constants/
│           └── reportsFilters.ts         # Period preset metadata
└── types.ts                              # Strict TypeScript domain & API types (zero `any`)
```

### Files to Remove (Phase B, after approval)
- `src/features/reports/screens/Reports/components/FinancialTrendChart.tsx`
- `src/features/reports/screens/Reports/components/RevenueStreamsChart.tsx`
- `src/features/reports/screens/Reports/components/ExpensesBreakdownChart.tsx`
- `src/features/reports/screens/Reports/constants/mockFinancialData.ts`
- `src/features/reports/screens/Reports/constants/reportsTableHeaders.ts` (if superseded by typed statement table columns)

*(Note: `chart.js` and `react-chartjs-2` remain in `package.json` because `Dashboard` still uses them.)*

---

## 2. File Responsibilities & Component Boundaries

| File | Responsibility | Coupling |
| :--- | :--- | :--- |
| `api/reportsQueries.ts` | Owns `reportKeys`, `financialSummaryQueryOptions`, and `useFinancialSummaryQuery`. Validates API envelope via `unwrapApiEnvelope` & `decimalStringToMinorUnits`. | Depends only on `httpClient`, `queryKeys`, `money.ts`, `date.ts`, `responseEnvelope.ts`. |
| `domain/financialPeriods.ts` | Pure functions mapping `(preset, anchorDate)` → `{ from, to, label, previousRange, monthKey }`. Handles leap years, Cairo timezone, and half-year/quarter bounds. | Depends only on `src/shared/utils/date.ts`. Zero React/TanStack imports. |
| `domain/financialCalculations.ts` | Pure functions using `BigInt` minor units to compute revenue stream shares (Subscription % vs Store %), expense-to-revenue ratio, and optional cache-only period-over-period deltas. | Depends only on `src/shared/utils/money.ts`. Zero `any`, zero floating-point money math. |
| `hooks/useFinancialReport.ts` | Manages URL-synced period selection, invokes `useFinancialSummaryQuery`, reads the optional cached previous period, and builds Arabic or English PDF output from the loaded summary. | Connects `domain/*`, `api/*`, `jspdf`, and `html2canvas` to `screens/Reports/index.tsx`. |
| `components/ReportsHeader.tsx` | Displays the resolved period and an owner export menu. The menu offers `العربية` and `English`; CSV export is removed. | Receives typed period/export props and uses Mantine `Menu`. |
| `screens/Reports/components/*` | Pure presentational components receiving typed props. No direct `apiRequest` or `useQuery` calls inside UI components. | Reusable, easily testable in isolation. |

---

## 3. Shared Resources & Reusability Strategy

- **Reused from `src/shared/utils/`:**
  - `date.ts`: `todayInCairo`, `currentMonthInCairo`, `firstDayOfMonth`, `lastDayOfMonth`, `daysInMonth`, `isRealCalendarDate`, `isValidMonth`.
  - `money.ts`: `decimalStringToMinorUnits`, `minorUnitsToDecimal`, `formatEgpMoney`.
  - `apiErrors.ts`: `getApiErrorMessage` for actionable error banners.
- **PDF export dependencies:**
  - `jspdf`: generates the downloaded PDF document.
  - `html2canvas`: renders a standalone language-specific HTML report template for consistent Arabic/English layout.
- **Reused from `src/features/expenses/api/expensesQueries.ts`:**
  - `monthlySummaryQueryOptions(month, { enabled })` for calendar-month expense category breakdowns.
- **Reused from `src/shared/components/ui/`:**
  - `Tables/*` primitives (`TableContainer`, `TableHeader`, `TableBody`, `TableEmptyState`) for consistent table styling and accessibility.
- **Shared with `src/features/dashboard/`:**
  - `Dashboard` continues to import `financialSummaryQueryOptions` and `reportKeys` from `reportsQueries.ts` with zero breaking changes.
