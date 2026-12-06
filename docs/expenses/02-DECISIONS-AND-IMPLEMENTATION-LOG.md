# 02 — Decisions and Implementation Log

# Part A — Decision Records

> **Revision 2 (2026-12-01) — Owner Decisions**
>
> 1. **Period selection:** Monthly / Quarterly / Half-yearly / Yearly for a selected year (replaces the month-only picker).
> 2. **Dashboard:** The current-month total may be fetched (at most 1 request); the Revenue-vs-Expenses trend must **not** cause backend requests — it reuses the frontend cache only.
>
> **How to read this part:**
>
> ADR-01 … ADR-16 keep their original text unchanged. Where an ADR is affected, an **"Amendment (Revision 2)"** block is appended to it and **wins** over the original wording wherever the two differ.
>
> New decisions are **ADR-17 … ADR-20** (after ADR-16).
>
> - **Amended:** ADR-02, ADR-04, ADR-05, ADR-09, ADR-11.
> - **Not affected:** ADR-01, 03, 06, 07, 08, 10, 12, 13, 14, 15, 16.
> - **Open questions closed by the owner:** OQ-1 (period filter), OQ-4 (dashboard trend).
> - **Full design:** `01-SYSTEM-DESIGN.md` (§4.1, BR-13..15, EC-R*, EC-H*, AC-26..39).

---

## ADR-01 — Use the TanStack Query Setup That Already Exists

**Amendment (Revision 2) — wins over the text above where they differ (see ADR-17, ADR-18):**

- The per-month `monthly-summary` entry is now the single shared **building block**: the Expenses page composes every period from it (ADR-17) and the Dashboard reads the same entries.
- The Dashboard's current-month widget still uses the shared summary hook (fetches once only if the month is not cached). The Dashboard **trend** reads the same per-month entries **read-only** (`enabled:false`), so it never causes a request (ADR-18).
- The paginated list is still private to the Expenses page.
- Additionally rejected: *Dashboard fetching several months for its own trend* — extra backend traffic; contradicts the owner's decision.

---

## ADR-03 — One `queryOptions` Factory per Query = Single Source of Truth

**Amendment (Revision 2):**

- `staleTime: Infinity` and `refetchOnMount: true` are **unchanged** for the list, month-summary and future-probe queries.
- The month-summary entry's `gcTime` is raised from 30 minutes to **2 hours**: it is the reusable building block for every period view and for the Dashboard trend, so it should survive normal navigation. List and probe entries stay at 30 minutes. (Tunable constant — OQ-8.)
- Summary and probe queries use `retry:false` (SEC-14, EC-R13): a failed month is shown as failed and retried only by the user.
- A query observed with `enabled:false` (Dashboard trend) is not "active": it never fetches and is not refetched by invalidation; it only re-renders when the entry changes (EC-C9).
- Additionally rejected: *`gcTime: Infinity`* — unbounded memory until reload; *persisted cache* — still rejected (SEC-6).

---

## ADR-05 — Invalidate-and-Refetch After Create (Not Optimistic, Not Manual Splice)

**Amendment (Revision 2) — wins over the "Decision" line above:**

- Invalidation is **scoped**, not the whole `['expenses']` root.
- The affected month is read from the **response's `expense_date`** (`YYYY-MM` string slice, no timezone conversion).
- On `2xx`, invalidate with `refetchType:'active'`:
  1. That month's summary entry `['expenses','monthly-summary',{month}]`.
  2. The list root `['expenses','list']` (covers list pages and the future probe).
  3. The `['reports']` root.

**Reason:**

With period views, invalidating the whole `['expenses']` root would refetch **every active month summary** (up to 12 on a Yearly view).

**Expected cost:**

- Yearly view = `POST` + 1 summary + 1 list (+ 1 probe if active).
- Monthly view = `POST` + 1 list + 1 summary (AC-08).

Additional details:

- Inactive entries are only marked invalid and refetch the next time something mounts them (AC-12).
- A create dated in a future month while the probe is active refetches the probe, and the future months are fetched if it now reports > 0 (AC-35).
- Additionally rejected: *invalidating all month summaries of the period* or *the `['expenses']` root* (up to 12 requests for one change).
- Unchanged: not optimistic, no `setQueryData` splice; the backend response is the truth.

---

## ADR-06 — Duplicate-Click Protection in Four Layers, Reusing Existing Transport Dedupe

**Decision:** disabled button + modal lock → **synchronous `useRef` lock** in the submit handler → existing `runWithRequestDeduplication` → (server idempotency N/A).

---

## ADR-09 — Period Filter

Product can revisit via OQ-1.

**Amendment (Revision 2) — superseded in part by ADR-17:**

- OQ-1 is **resolved** by the owner: the single month control becomes a **period selector** (Monthly / Quarterly / Half-yearly / Yearly + selected year).
- It scopes the table (`from`/`to` = period bounds), the KPI cards and the chart (composed from monthly summaries).
- Default stays *Monthly, current Cairo month*.
- The rejected alternative *"Quarter/year presets — would need 3/12 summary requests"* is **reversed**: the owner accepted that cost; ADR-17 and ADR-20 bound it (reuse of cached months, concurrency cap of 4, no automatic retries).
- Unchanged: the category filter affects the table only; client-side aggregation of the list stays rejected.

---

## ADR-10 — Remove UI the Contract Cannot Support (Instead of Faking It)

**Decision:** Remove `title`, `vendor`, `receipt_number`, `type`, search, page size, edit, delete, the demo toggle and the fake trend badge; remove the localStorage path.

---

## ADR-11 — Exact Financial Arithmetic

**Why:** Avoids float drift and the existing `formatCurrency` rounding bug (F10). Backend totals are authoritative.

**Rejected:**

- *Summing `Number(amount)` client-side* (precision, wrong across pages).
- *Reusing `formatCurrency` as-is* (drops piastres).
- *Sending amount as string* (contract shows number).

**Amendment (Revision 2) — narrows "never add money in the browser":**

- The **only** permitted client-side arithmetic is **exact integer minor-unit (piastre) addition** of backend-provided decimal strings, to compose a period total from monthly summaries. No floating point, no `Number(amount)`.
- Each category `total` must match a strict `digits[.1–2 digits]` pattern; a malformed value marks **that month** as invalid data, never `NaN` (EC-R12).
- The backend's `total_expenses` JSON number is **not** used for period totals. A single month is the smallest period, so the Dashboard widget and the Monthly view show the same exact sum.
- Percentages/shares stay display-only. The `amount` sent on create is unchanged (JSON number after validation).

---

## ADR-12 — Cairo-Time Date Helpers

---

## ADR-16 — Project Structure

**Decision:** `plans` is the cleanest, newest example in the repo; consistency reduces review cost.

**Rejected:**

- *Keeping data logic inside `screens/Expenses/hooks`* (mixes server state with screen state).
- *Creating `src/Service/...`* (mentioned in stale docs only).

---

# New Decision Records — Revision 2

## ADR-17 — Period Selection (Monthly / Quarterly / Half-yearly / Yearly + Year), Composed from Monthly Summaries

*(Revision 2)*

### Decision

The Expenses page has a **period**:

```ts
{
  type: month | quarter | half | year,
  year,
  value
}
```

Where:

- `value` = month 1–12.
- `value` = quarter 1–4.
- `value` = half 1–2.
- `value` is not required for year.

**Default:** Monthly, current Cairo month.

**Selectable years:** 2000 … current year + 1.

**Calendar periods only (BR-13).**

A period resolves to:

- An ordered list of `YYYY-MM` months.
- `from` (first day of the first month).
- `to` (last day of the last month).

### Table

One list query over `[from, to]` (+ `category`, `page`), server-paginated (ADR-08).

### KPIs and Chart

The **exact sum**, in integer minor units, of the period's **per-month `monthly-summary` entries** (ADR-11 amendment).

The category filter does not affect them.

### Reuse

Every month entry is a reusable building block (Q4 ⊂ H2 ⊂ Year).

Widening or narrowing the period requests **only the months not already cached**.

The Dashboard reads the same entries (ADR-02, ADR-18).

### URL

```text
?period=quarter&year=2026&value=4&category=rent&page=2
```

Invalid values normalise to defaults (EC-R9).

Switching type keeps the year and picks the sub-period containing the previous month's first day (EC-R2).

Changing period, year or category resets the page.

### Months Requested

All months of the period up to and including the current Cairo month; future months only per ADR-19.

### Why

`monthly-summary` is month-only and the contract is frozen, so a period can only be built from months.

Per-month entries give:

- Exact, category-level totals.
- Maximum reuse between period types and between the page and the Dashboard.
- Per-month failure isolation.

The cost is explicit and bounded (ADR-20, OQ-9):

| First View | Requests |
|---|---:|
| Past quarter | 4 |
| Half-year | 7 |
| Year | 13 |

Once per session, then cached.

### Rejected

- *`/reports/financial-summary` with free `from/to`* — 1 request, but totals only (no category breakdown), it belongs to Reports, and it gives the Dashboard nothing reusable.
- *One cache entry per period (quarter/year keys)* — no reuse: Q4 then Year would refetch the same months.
- *Summing the cached list client-side / fetching all list pages* — wrong beyond page 1, or N requests (ADR-02, ADR-08).
- *Free date-range picker* — unbounded request fan-out and no calendar semantics for the summaries.
- *Fiscal-year offsets* — not requested; calendar periods only (OQ-5).
- *Waiting for a backend range-summary endpoint* — contract is frozen; recorded as GAP-5 (it would cut a Yearly view from 13 requests to 2).

---

## ADR-18 — Dashboard: Current-Month Total May Fetch; the Trend Is Cache-Only

*(Revision 2)*

### Decision

**1. Current-Month Widget**

Uses the shared summary hook/`queryOptions` for the current Cairo month.

- Cached → 0 requests.
- Not cached → exactly 1 request.

**2. Trend (Revenue vs Expenses)**

Reads the per-month summary entries with the **same `queryOptions` but `enabled:false`**.

- Reactive to the cache.
- Never starts a fetch.
- Not "active" (so invalidation does not refetch it).
- **0 backend requests, always.**

**3. Missing Months**

Months not in the cache are **gaps** shown as "not loaded", never zero (EC-H1).

The trend fills in as a side effect of the Owner visiting Expenses (e.g. Yearly) and updates reactively when the Expenses page refetches a month (EC-H4).

**4. Expenses Series Only**

Revenue and net profit are omitted, not faked: nothing in any cache provides them (EC-H2, OQ-7).

**5. Owner Only**

The widget and trend are not rendered and their queries are disabled for a Receptionist (EC-A3, SEC-15).

The cache is cleared on logout/login (SEC-7).

**6. Load Trend Button**

No "load trend" button by default (EC-H3); it can be added later as an explicit opt-in.

### Why

The owner's requirement is to minimise backend traffic and rely on data already in the frontend cache.

The month-summary entries already exist because of ADR-17, so the trend costs nothing extra.

### Rejected

- *Dashboard fetches the last N months for the trend* — extra requests; contradicts the requirement.
- *`queryClient.getQueryData` reads* — not reactive (stale until something else re-renders); repeats the ADR-03 problem.
- *`ensureQueryData` / prefetch on the Dashboard* — starts fetches.
- *Showing missing months as 0* — false financial data.
- *Mock/invented revenue or net profit* — fake numbers on a finance screen (ADR-10 principle).
- *Copying data into a separate dashboard store* — second source of truth that can drift.
- *`/reports/financial-summary` for the trend* — new requests; Reports is still mock (OQ-7).

---

## ADR-19 — Future Months: Probe First, Request Only If Needed

*(Revision 2)*

### Decision

Months after the current Cairo month are requested only if a **future probe** finds data.

The probe is one list request:

- Page 1.
- No category.
- `from` = first day of the first future month of the period.
- `to` = period end.
- **Only `meta.total` is used.**

**Probe result:**

| Condition | Action |

| `total > 0` | Request all future months of the period. |
| `total = 0` | Request none. |

Additional rules:

- It runs only when the period contains future months and the user is the Owner.
- If the whole period is in the future, probe and main list share the same key (1 request).
- A create dated in a future month invalidates the list root, so the probe refetches while active and the totals include the new expense (AC-35).

### Why

The API allows future-dated expenses (OQ-6, e.g. prepaid rent).

Silently leaving them out of totals is unacceptable on a finance screen, but paying for ~9 empty month requests on every "this year" view is wasteful.

The probe costs at most 1 request.

### Rejected

- *Always request all months of the period* — wasted requests (e.g. viewing the current year in March).
- *Never request future months* — silently drops future-dated expenses from totals (violates the spirit of BR-14).
- *Assume no future-dated expenses exist* — not guaranteed by the contract.

**Conditional note:**

If the business forbids future-dated expenses, the probe can be removed and future months skipped entirely (OQ-6).

---

## ADR-20 — Request Budget for Period Views: Concurrency Cap, Independent Failures, Never Partial Totals

*(Revision 2)*

### Decision

**1. Concurrency Cap**

Month-summary requests go through a **concurrency cap of 4** in flight.

A request that is queued but cancelled by navigation must not start.

**2. No Automatic Retries**

No automatic retries for summary/probe queries.

A `429` or any other error is surfaced to the user with a Retry action.

**3. Independent Month Results**

Each month **succeeds or fails independently**.

If any month failed or returned malformed data:

- The KPI/chart panel shows an **incomplete** state with "Retry failed months".
- Only the failed months are re-requested.
- **No totals** are displayed (BR-14).

The table (its own query) may still render (EC-U4).

**4. No Partial Totals**

Totals appear only when every requested month has loaded.

A partial sum is never presented as a total.

### Why

A Yearly view fans out to up to 12 summary calls (SEC-14).

Bursting them risks backend rate limiting, and automatic retries would multiply the load.

Showing a partial sum on a finance screen is worse than showing nothing.

### Rejected

- *Unlimited parallel requests* — 12-call bursts.
- *Strictly sequential requests* — slow Yearly views.
- *Automatic retry/backoff* — more traffic and 429 storms (consistent with ADR-14's no-auto-retry stance).
- *Show a partial sum with a warning* — misleading money.
- *All-or-nothing page failure (one failed month blanks everything)* — one month would discard the other loaded months and the table (EC-U4).

---

# Part B — Implementation Checklist

## Prompt 1 — Project Initialisation and Baseline

- Environment: Node `v22.19.0`, npm `10.9.3`.
- `GYM_API_BASE_URL`: required by the BFF; it must point to the upstream Laravel API, not this Next.js app.
- Clean install baseline: initial `npm ci` attempts were blocked by Windows EPERM while a Next development server held native LightningCSS/Next/Tailwind binaries. After stopping the specific running Next/Node processes, `npm ci` completed successfully.
- Dependency repair: `npm install` restored the workspace and added Prompt 1 dev tooling.
- Baseline lint: `npm run lint` passed with 14 existing unused-variable/import warnings.
- Baseline build: Next compilation passed; `npm run build` then failed on pre-existing TypeScript errors across unrelated attendance, auth, reports, shared UI, and utility files. No unrelated errors were fixed.

- [ ] i18n keys added in both `en.json` and `ar.json`
- [ ] Gaps GAP-1…4 and OQ-1…4 reported to the user
- [ ] *(Revision 2)* AC-26 … AC-39 each mapped to a test or a documented manual step
- [ ] *(Revision 2)* Period views: request counts match `01-SYSTEM-DESIGN.md` §4.1 (past quarter = 4, current quarter viewed in October = 3, Month inside an already-cached quarter = 0 summaries)
- [ ] *(Revision 2)* A create on a Yearly view never refetches all 12 months (POST + affected month + active list only)
- [ ] *(Revision 2)* Dashboard trend causes 0 expense requests in every case (verified); current-month widget at most 1
- [ ] *(Revision 2)* At most 4 month-summary requests in flight (verified)
- [ ] *(Revision 2)* Gaps GAP-5 and OQ-5 … OQ-9 reported to the user (OQ-1 and OQ-4 are resolved)

## Prompt 2 — Foundations: types, Cairo dates, params, validation, money

- Added the frozen expense contract types, Cairo-date helpers, period resolution, deterministic list/URL normalisation, shared Yup schemas, and exact piastre money helpers.
- Arabic-Indic digits are rejected consistently in the form and base amount formats; callers must enter ASCII digits. No conversion is performed.
- Amount UI accepts `0.01` and positive values up to `10000000` with at most two decimal places, and rejects empty, zero, negative, comma, exponent, scientific, letter, three-decimal, and Arabic-Indic input.
- Periods support Monthly, Quarterly, Half-yearly, and Yearly with years 2000 through current Cairo year plus one.
- Prompt 2 unit tests cover Cairo/UTC boundaries, leap months, strict dates and months, URL parameters, period boundaries, Yup payload stripping, amount edge cases, and exact minor-unit arithmetic.

## Prompt 3 — BFF routes and security hardening

- Added owner-only `GET`/`POST` handling for `/api/expenses`, owner-only `GET` handling for `/api/expenses/monthly-summary`, and a 405-only `/api/expenses/[id]` handler.
- List allow-list: `category`, `from`, `to`, and `page`. Unknown parameters are never forwarded. Category values outside the five-category union are dropped; malformed date ranges and invalid pages return the shared 422 validation shape.
- POST forwards only cleaned schema data; `gym_id` and unknown keys are stripped.
- Summary allow-list: only `month`; malformed or missing months return 422.
- Added the backward-compatible `search` and `noStore` proxy options. Existing callers continue forwarding their raw incoming search when no override is supplied.
- Expense responses set `Cache-Control: no-store`, including route-level 403/422/405 responses and upstream 503 configuration responses.
- Added route tests for receptionist no-fetch 403, exact forwarding, evil-param dropping, malformed query 422, POST stripping/rejection, 405 responses, upstream pass-through, no-store headers, and unchanged plans proxy behavior.

## Prompt 4 — Data layer

- Replaced the expenses query stub with shared `monthlySummaryQueryOptions` and `expenseListQueryOptions` factories; keys and cache timing are centralized in the expenses query module.
- Monthly summaries use key `['expenses','monthly-summary',{month}]`, `staleTime: Infinity`, `gcTime: 2 hours`, `retry:false`, and `refetchOnMount:true`.
- List keys use normalized params, `staleTime: Infinity`, `gcTime:30 minutes`, `refetchOnMount:true`, and `keepPreviousData` placeholder paging.
- Added cache-only Dashboard monthly-summary reads through `enabled:false`.
- Added a four-request summary concurrency limiter; aborted/queued requests do not start.
- Successful create invalidates only the response month summary, the expense list root, and the reports root with active refetches. Dashboard stats and unrelated month summaries are not invalidated.
- Added a synchronous in-flight promise lock to `createExpense`; the existing HTTP dedupe remains as the transport layer.
- Login now clears the whole TanStack Query cache before establishing the new session.
- Added query/options, cache-only, concurrency-cap, and scoped-create invalidation tests.

## Prompt 6 — Expense create form

- Replaced the expense form with the contract fields only: `category`, `amount`, `expense_date`, and `notes`.
- Default expense date comes from the Cairo calendar helper; amount remains text in the form and becomes a JSON number only after Yup validation.
- Submit uses only `useCreateExpenseMutation.createExpense`, including the synchronous in-flight lock and existing transport dedupe.
- Enter submit and repeated Save clicks share the same mutation call. Modal Escape/overlay/close controls remain locked while pending.
- 422 responses map `category`, `amount`, `expense_date`, and `notes` errors to matching fields; unknown fields use a generic translated message.
- Success waits for scoped invalidation, closes/resets the form, and shows the saved month. Expenses outside the visible period provide a "Jump to month" toast action that switches to that month.
- Network, 502/503/504 failures show an unconfirmed-result message and refetch the active list once without mutation retry.
- Added Cairo/default-field and 422 field-mapping tests.

## Prompt 7 — Dashboard expense widgets

- Replaced the dashboard monthly-expenses card with the shared current-Cairo-month monthly-summary query.
- The expense card is omitted for receptionists and remains owner-only; no expense summary request is enabled for them.
- Removed dashboard revenue and net-profit cards and the three-series revenue/expense/net-profit chart because no month-aligned authoritative cache source exists.
- Added a cache-only 12-month expense trend observer using `enabled:false`; uncached months remain gaps and never trigger fetches.
- The trend updates reactively as Expenses loads/refetches shared monthly-summary entries.
- Added focused dashboard shared-key and exact-money tests.

## Prompt 5 — Expenses screen

- Replaced the localStorage/mock expense screen hook with URL-driven period, category, and page state using the Prompt 2 period normalizers.
- Period selection supports Monthly, Quarterly, Half-yearly, and Yearly with the selected year and sub-period value.
- List/table data comes from the server with 15-row pagination; category affects only the list, while period summaries feed KPIs and chart.
- Removed search, fixed/variable controls, page-size control, demo empty toggle, table edit/delete actions, and fake trend/fixed/variable cards.
- Summary and list states remain independent, with retry actions and page clamping for pages beyond `last_page`.
- Both expense routes remain owner-protected by `RoleGuard`.

## Prompt 8 — Verification traceability and QA

### Command results
- `npm test`: 9 test files passed, 48 tests passed.
- `npm run lint`: passed, with 13 existing unused-variable/import warnings.
- `npm run build`: compilation reached TypeScript and failed on existing workspace errors across unrelated attendance, auth, reports, shared UI, and utility files. The expenses trace identified and corrected two local typing issues before the final source review.
- Devtools: source import is gated by `process.env.NODE_ENV === 'development'`; the production `.next` scan found no `ReactQueryDevtools` or `react-query-devtools` text.
- Browser persistence: static source scan found no `gym_expenses`, `localStorage`, `sessionStorage`, or `IndexedDB` use under `src/features/expenses`.

### Acceptance traceability

| AC | Evidence / status |
|---|---|
| AC-01, 02, 04, 05, 06 | Key/options and cache behavior in `queryLayer.test.ts`; live network counts remain manual. |
| AC-03, 12 | Shared month key and scoped invalidation assertions in `queryLayer.test.ts`; mount/remount counting remains manual/MSW. |
| AC-07 | In-flight lock, concurrency test, and transport dedupe implementation; rapid-click/Enter browser count remains manual. |
| AC-08 | Scoped month/list/reports invalidation assertion in `queryLayer.test.ts`; dashboard-stats and unrelated roots are untouched. |
| AC-09, 11 | Form foundation tests, 422 mapping tests, and create outcome implementation; live toast/list behavior remains manual. |
| AC-10 | `form.test.ts` validates recognized field mapping and unknown-field fallback. |
| AC-13, 38 | BFF receptionist no-fetch test and owner-only dashboard expense code; browser deep-link is manual. |
| AC-14, 15, 16, 18 | Automated tests in `routes.test.ts`. |
| AC-17 | Logout/login cache-clear implementation; browser storage/QueryClient verification remains manual. |
| AC-19 | `money.test.ts` exact formatting and piastre arithmetic. |
| AC-20 | `date.test.ts` UTC/Cairo boundary and calendar tests. |
| AC-21, 22, 33 | `params.test.ts` and URL/list/page implementation; browser round-trip remains manual. |
| AC-23 | Independent loading/error/empty implementations; visual RTL/dark verification remains manual. |
| AC-24 | Static scan found no expense localStorage, edit/delete, search, page-size, or nature fields. |
| AC-25 | Tests/lint pass; build sign-off is blocked by existing workspace TypeScript failures. |
| AC-26–29 | Period resolver/boundary tests cover quarters, halves, leap years and year bounds; live probe counts remain manual/MSW. |
| AC-30 | Incomplete-state implementation exists; isolated failed-month retry network test is not present. |
| AC-31 | `money.test.ts` covers exact `0.10 + 0.20`, malformed strings and large exact values. |
| AC-32 | Concurrency limiter test proves max active tasks = 4. |
| AC-34 | Cairo date and period boundary tests cover leap February and year limits. |
| AC-35 | Future probe and list-root invalidation implementation; live future-create verification remains manual. |
| AC-36, 37, 39 | Cache-only dashboard options and expense-only trend tests/code; live zero-request counting remains manual/MSW. |

### Manual browser QA script

1. Open `/dashboard/expenses` as Owner with an empty cache; confirm 1 list plus 1 summary GET.
2. Navigate away and return; confirm 0 expense requests and no skeleton.
3. Switch month; confirm 1 list plus 1 summary GET.
4. Change category; confirm 1 list GET and 0 summary GET.
5. Change page; confirm list GET only.
6. Rapidly click Save or hold Enter; confirm exactly 1 POST.
7. Submit invalid/zero/three-decimal data; confirm 422, preserved values and 0 refetches.
8. Force network/502/503/504 create failure; confirm no retry, dedicated message, and 1 list refetch.
9. Create for a different/future month; confirm month toast and Jump-to-month action.
10. Open Dashboard after Expenses; confirm current-month summary cache hit = 0 requests.
11. Open Dashboard first, then Expenses; confirm the same month's summary requested once total.
12. Create while Dashboard is inactive, then mount it; confirm exactly 1 summary GET.
13. Sign in as Receptionist; confirm redirect/no widget and 0 expense requests.
14. Logout/login as another user; confirm expense QueryClient entries and browser financial storage are cleared.
15. Check Arabic RTL and dark/light themes, two-decimal EGP, pager and table alignment.
16. Set system time across UTC/Cairo midnight and verify today/current month rollover.

### Sign-off status
- [ ] i18n keys in both locales — implemented
- [ ] AC-26–39 live request-count verification — manual/MSW verification not run
- [ ] AC-25 production build sign-off — blocked by existing workspace TypeScript failures
- [ ] Browser Network, RTL/dark, storage and role verification — not run