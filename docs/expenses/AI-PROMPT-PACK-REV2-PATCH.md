# Expenses ↔ API Integration — AI Prompt Pack
## Revision 2 alignment patch — 2026-12-01

> This is a targeted patch for the latest AI Prompt Pack (Prompts 0–9) supplied by the owner.
> Preserve its existing prompt order, repository-specific instructions, and unrelated wording.
> Replace the stale defaults and amend only the prompts listed below.
>
> The latest `01-SYSTEM-DESIGN.md` is the implementation source of truth.
> The latest `02-DECISIONS-AND-IMPLEMENTATION-LOG.md` is the decision authority.
> Do not restore any requirements or decisions the owner removed.

---

## 1. Replace the Defaults table entries

| Item | Current default / resolution |
|---|---|
| OQ-1 — Period filter | **Resolved:** Monthly / Quarterly / Half-yearly / Yearly + selected calendar year. Periods are calendar-based; fiscal-year offsets are not supported. |
| OQ-4 — Dashboard trend | **Resolved:** implement the expenses trend as a reactive cache-only view. It must cause **zero** backend requests. |
| Dashboard current-month total | May fetch the current month's shared monthly-summary once if not already cached; otherwise zero requests. |
| Period totals | Compose from reusable per-month summary cache entries; show no total until every required month has loaded successfully. |
| Dashboard revenue/net profit | Omit these series; no month-aligned authoritative cache source exists yet. |

Remove the old defaults saying “Month picker only” and “trend out of scope”.

---

## 2. Prompt 0 — Global instructions and source-of-truth rules

Update the referenced decision range from ADR-01…ADR-16 to include **ADR-17…ADR-20**.

Add these non-negotiable rules:
- Follow the latest System Design and latest Decision Log. Do not revive deleted UI, fields, endpoints, or previously removed decisions.
- The API contract is frozen. Do not invent or request a new multi-month endpoint.
- The four supported period types are `month`, `quarter`, `half`, and `year`, always with a selected calendar year.
- Backend request count and Dashboard network traffic are explicit acceptance requirements, not optional optimizations.
- Do not silently deviate from an ADR. If a deviation is unavoidable, stop and report it before implementation; record a new deviation ADR only after approval.

---

## 3. Prompt 2 — Shared utilities, types, dates, and money

Amend the task to include:
- A validated period model: `{ type: 'month' | 'quarter' | 'half' | 'year', year, value }`.
- Pure utilities that resolve a period into ordered `YYYY-MM` months and inclusive `from` / `to` dates.
- Calendar boundaries only: Q1 Jan–Mar, Q2 Apr–Jun, Q3 Jul–Sep, Q4 Oct–Dec; H1 Jan–Jun; H2 Jul–Dec; Year Jan–Dec.
- Supported years: 2000 through current year + 1; default to Monthly/current Cairo month.
- URL parsing/normalisation for `period`, `year`, optional `value`, `category`, and `page`; invalid values fall back safely. A period/year/category change resets page to 1.
- Boundary tests for quarters, halves, leap-year February, Dec 31 / Jan 1, and year limits.
- Exact money composition using integer minor units (piastres); never use floating-point addition. Validate malformed decimal strings and never allow `NaN`.
- Preserve the existing Cairo-time date behavior for “today” and current month.

Do not use `Date.toISOString()` as a shortcut for Cairo calendar dates.

---

## 4. Prompt 4 — Query layer, shared cache, and bounded summary loading

Replace any monthly-only query assumptions with the following:
- Keep the existing single TanStack QueryClient and queryOptions pattern.
- Monthly summaries are reusable building blocks with key:
  `['expenses', 'monthly-summary', { month: 'YYYY-MM' }]`.
- The Expenses page requests the monthly summaries required by the selected period. Cached months are reused across period changes.
- Use a concurrency cap of **4** for monthly-summary requests. Do not automatically retry summary requests.
- The period's list is one server-driven paginated request per page over the selected period's `from/to` bounds (plus the one future probe only when required).
- For a period containing future months, probe the future date range with the list endpoint. Fetch future-month summaries only if the probe's `meta.total > 0`. If the entire selected period is in the future, reuse the same list key rather than duplicating the request.
- A period total/category breakdown is available only after every required month succeeds. If any month fails or has malformed money data, show an incomplete state and retry only failed months; never display a partial total.
- Keep monthly-summary `staleTime: Infinity`, `gcTime: 2 hours`; list/probe `staleTime: Infinity`, `gcTime: 30 minutes`, following the System Design.
- Keep `refetchOnMount: true`; no polling, focus refetch, reconnect refetch, or persisted cache.
- Dashboard current-month summary shares the same queryOptions and may fetch only when uncached.
- Dashboard trend must be a reactive **cache-only** observer (disabled query or equivalent reactive cache subscription); it must not trigger a fetch. Do not implement it with a non-reactive `getQueryData`-only read.

---

## 5. Prompt 5 — Expenses page UI and URL-driven period selection

Replace month-only URL and picker instructions:
- Replace `?month=YYYY-MM` with `?period=month|quarter|half|year&year=YYYY&value=...&category=...&page=...`.
- Build the selector for Monthly / Quarterly / Half-yearly / Yearly plus year. `value` is the month number, quarter number, or half number; it is omitted for Yearly.
- The selected period controls the table's inclusive `from/to`, KPI totals, and category breakdown.
- Category filter applies to the table only.
- Changing period, year, or category resets page to 1.
- Keep server pagination fixed at 15 rows. Do not add a page-size control or client-side aggregation of list rows.
- Show a clear incomplete state when one or more monthly summaries fail; no partial KPI/chart total.
- Maintain loading/error/empty/retry states independently for the table and summary panel.

---

## 6. Prompt 7 — Dashboard expense widgets and trend

Remove the instruction that says not to build a multi-month trend.

Implement:
- Current-month expense total using the same shared monthly-summary cache entry as Expenses. It may make at most one request if uncached.
- An expenses trend that reads only monthly-summary entries already present in the frontend cache. It must generate **zero** requests, including for uncached months.
- Uncached months are visible gaps / “not loaded”, never zero.
- The trend updates reactively when the Expenses page loads or refreshes a month.
- Do not fetch a list, monthly summaries, or any other endpoint specifically for the trend.
- Do not render expense widgets/trend for Receptionists; queries remain disabled and no expense request may occur.
- Do not fabricate revenue or net profit. Omit those series until Reports provides month-aligned cached financial summaries.

---

## 7. Prompt 8 — Acceptance criteria and verification

Extend the acceptance checklist to include **AC-26 through AC-39** from the latest System Design. Do not renumber or rewrite existing AC identifiers.

At minimum, explicitly verify:
- Past Quarter: 1 list + 3 monthly summaries when nothing is cached.
- Switching to a month already included in that quarter causes zero summary requests.
- Widening a cached quarter to a half-year fetches only missing months.
- Current-year Yearly view uses the one future probe and fetches future summaries only when `meta.total > 0`.
- A failed month prevents all period totals; retry fetches only failed months.
- Exact integer minor-unit arithmetic, including `0.10 + 0.20 = 0.30`.
- No more than 4 summary requests are in flight.
- URL round-trip and period boundary tests.
- Successful create invalidates only the affected month summary, list root, and reports root; never fan out across all 12 months or invalidate dashboard stats.
- Dashboard current-month total uses at most one request; trend uses zero requests.
- Uncached trend months are gaps; revenue/net profit are not invented.
- Receptionist sees no expense widget and causes zero expense requests.

Request counts must be verified at the network boundary (e.g. MSW handler counters / DevTools), not inferred from hook state.

---

## 8. Prompts 1, 3, 6, and 9

Keep their existing scope unless they contain a direct contradiction with the latest System Design or ADR-17…ADR-20. In particular:
- Prompt 1's test setup must support the new period utilities, concurrency cap, future probe, and cache-only Dashboard assertions.
- Prompt 3 must not hard-code month-only query parameters or a month-only summary consumer.
- Prompt 6 must not reintroduce the old month-only picker or dashboard trend prohibition.
- Prompt 9's final verification must use AC-01…AC-39 and the updated sign-off checklist.

---

## 9. Cross-file consistency check before implementation

Before executing any implementation prompt, confirm:
1. Prompt 0 references ADR-01…ADR-20.
2. No prompt says “month picker only”.
3. No prompt says the Dashboard trend is out of scope.
4. The Dashboard trend is cache-only and cannot issue a request.
5. Period KPIs use monthly summaries, not visible list rows.
6. The API contract has not been changed.
7. The Implementation Log remains empty until work is actually performed.
