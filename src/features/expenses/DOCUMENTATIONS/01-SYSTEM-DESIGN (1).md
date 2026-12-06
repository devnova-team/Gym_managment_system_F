Expenses ↔ API Integration — System Design

> Scope: connect the **Expenses** feature (Feature 6) to the backend using **TanStack Query**, so that
> (1) the Owner can view expenses by **Monthly / Quarterly / Half-yearly / Yearly** period for a **selected year**,
> with the list and the totals both following that period,
> (2) the page never refetches data it already has,
> (3) the Dashboard shows the current month's total and an expenses trend **without making extra backend requests**
> (it reuses what is already in the frontend cache),
> (4) the cache is refreshed only when data really changes, and
> (5) clicking "Add" many times sends exactly one request.
>
> **Revision 2 (2026-12-01):** period selection (Monthly/Quarterly/Half-yearly/Yearly) and cache-only dashboard trend added at the owner's request.
> This changes ADR-02, 04, 05, 09, 11 and adds ADR-17..20 (see file 02).
>
> Hard constraint: **the API contract (`API_Documentation.pdf`, section 8) cannot change.** Where the UI and the contract disagree, the contract wins.

---

## 1. What I found in the codebase (analysis)

| # | Finding | Why it matters |
|---|---------|----------------|
| F1 | Next.js 16 App Router + React 19, with a **BFF**: browser → `/api/*` Next route handlers → Laravel. Auth tokens are HttpOnly cookies; the browser never sees the JWT. | All expense calls must go through `/api/expenses*`. No direct calls to Laravel. |
| F2 | **TanStack Query v5 is already installed and mounted** (`Providers.tsx` → `makeQueryClient`). Defaults: `staleTime 5m`, `gcTime 30m`, `refetchOnWindowFocus false`, no retry on 4xx, mutations never retry. | "Initialising" TanStack Query is **not** needed. Only per-feature configuration is. |
| F3 | `httpClient.ts` already gives: single-flight token refresh on 401, `ApiError(status, data)`, and `runWithRequestDeduplication` for **non-GET** calls (identical in-flight POSTs share one promise). | Layer 3 of duplicate-click protection already exists; reuse it, do not rebuild it. |
| F4 | `expensesQueries.ts` is a **stub** (list + create). The screen does not use it. | Replace/extend it; it is the right file. |
| F5 | The Expenses screen is **100% mock**: `useExpenses` reads `localStorage['gym_expenses']`, filters/paginates/aggregates in the browser, hard-codes "now = 2026-10-01", shows a fake "-4.0% vs last month" badge, and has a demo "empty state" toggle. | All of it must go. Leftover `gym_expenses` in localStorage is also financial data sitting in the browser. |
| F6 | **No BFF route exists for expenses.** Requests currently fall to the catch-all `api/[...path]` (no role check, no validation). `plans` shows the house pattern: `requireRole` + yup `validateJsonBody` + `proxyBackendRequest`. | Add dedicated routes following the `plans` pattern. |
| F7 | `/api/dashboard/stats` returns members/attendance only — **no expense data**. The dashboard "Revenue vs Expenses" chart is mock. | The dashboard can only get expense numbers from the expenses endpoints. The right shared cache entry is `monthly-summary`. |
| F8 | The stub's `onSuccess` invalidates `dashboard` too. Dashboard stats do not contain expenses. | That refetch is **an unneeded request** — remove it. |
| F9 | `membersQueries.ts` uses `refetchOnMount: false`. **Do not copy this.** In TanStack v5, `refetchOnMount: false` also blocks the refetch of *invalidated* inactive queries, so a list changed elsewhere would show stale data forever. Members get away with it because they patch the cache by hand. | Expenses must keep `refetchOnMount: true` and rely on `staleTime: Infinity` + invalidation. |
| F10 | `formatCurrency` uses `maximumFractionDigits: 0`. | 5,000.75 EGP displays as 5,001. Wrong for money. Needs 2 decimals for expenses. |
| F11 | Default date in the form is `new Date().toISOString().split('T')[0]` → **UTC** date. | Between 00:00–03:00 Cairo time it is "yesterday". The API's reporting timezone is `Africa/Cairo`. |
| F12 | `README.md` / `DEVELOPER_GUIDE.md` still describe RTK Query and `src/Service/...`. The code has no Redux. | Docs are stale. **Code is the source of truth**; do not follow the RTK sections. |
| F13 | `Documentation.md` says "record, **edit, delete** expenses". The API contract says: *"The current expense endpoints do not expose update or delete operations."* | Contract wins. No edit/delete in this task. Raise with backend (see §9). |
| F14 | No test runner in the repo (lint is `oxlint`). | A small test setup is needed to prove the cache behaviour (see Prompt 1). |
| F15 | `AuthProvider.logout()` calls `queryClient.removeQueries()`; a 401 that fails refresh does a hard redirect (memory cleared). | Cache is already wiped on logout. We add: wipe on login too (defence in depth). |

---

## 2. API contract (frozen) — expenses

All endpoints: JWT Bearer, **Owner only**, scoped to the token's gym.

| Endpoint | Purpose | Notes |
|---|---|---|
| `GET /api/expenses?category&from&to&page` | Paginated list | **15 per page, fixed.** Categories: `rent, salaries, bills, maintenance, other`. `from`/`to` inclusive `YYYY-MM-DD`. Response: `{ data: [...], links, meta{current_page,last_page,per_page,total,...}, success, message }`. Sort order **not specified**. |
| `POST /api/expenses` | Create | Body: `category`, `amount` (> 0), `expense_date` (`YYYY-MM-DD`), `notes?`. `gym_id` must **not** be sent. `201` with the created record. |
| `GET /api/expenses/monthly-summary?month=YYYY-MM` | Totals by category | `month` required. Zero-spend categories are **omitted**. `total_expenses` is a number; category `total` values are decimal strings. |
| *(none)* | Update / delete | **Do not exist.** |

Expense record: `id, gym_id, category, amount (decimal string "5000.00"), expense_date, notes, created_at, updated_at`.
Errors: `401 {message:"Unauthenticated."}`, `403`, `422 {message, errors:{field:[...]}}` (the `message` text differs between endpoints — read `errors` first).

### UI ↔ contract gap (decisions in `02-…`)

| Current UI element | In contract? | Resolution |
|---|---|---|
| `title`, `vendor`, `receipt_number` | ❌ | Remove from form, table, payload |
| `type` (fixed/variable) + the two KPI cards for it | ❌ | Remove |
| Free-text search | ❌ (no param) | Remove |
| Page-size selector | ❌ (fixed 15) | Remove; page number only |
| Edit / Delete actions | ❌ | Remove |
| Period selection: Monthly / Quarterly / Half-yearly / Yearly + year | ⚠️ the **list** accepts any `from/to`, but the **summary** is month-only | Table = one list query over the period bounds; totals/chart = exact sum of cached **monthly** summaries (ADR-17) |
| KPI totals / doughnut computed from the visible list | ⚠️ list is only 15 rows | Source from the period's monthly summaries (ADR-17) |
| "-4.0% vs last month", demo empty toggle | ❌ fake | Remove |

---

## 3. Business rules (BR) the implementation must respect

- **BR-1** Only the **Owner** may see or request expense data. A Receptionist must never trigger an expenses request (not even one that would return 403).
- **BR-2** Multi-tenancy: the client **never** sends `gym_id`; the backend derives it from the JWT.
- **BR-3** Categories are exactly: `rent, salaries, bills, maintenance, other`.
- **BR-4** `amount > 0`; money is exact to 2 decimals. The client never uses floating point for money. The **only** client-side arithmetic allowed is **exact integer minor-unit (piastre) addition** to combine backend-provided monthly totals into a period total (ADR-11). The backend's `total_expenses` JSON number is not used for periods.
- **BR-5** Dates are `YYYY-MM-DD`. "Today" and "this month" are computed in **Africa/Cairo**.
- **BR-6** Expenses are **create-only** in this contract.
- **BR-7** Expenses feed the financial report (`net_profit = revenue − expenses`), so a new expense makes any cached **financial summary** stale.
- **BR-8** Product principle (project doc §1): the screen must answer *"what needs my attention now?"* — i.e. how much was spent this month and where — not just list rows.
- **BR-9** Every screen handles Loading / Error / Empty / Disabled, in LTR and RTL (Arabic), dark and light.
- **BR-13** Periods are **calendar-based in Africa/Cairo**, always inside a *selected year*: Monthly = 1 month; Quarterly = Q1 Jan–Mar, Q2 Apr–Jun, Q3 Jul–Sep, Q4 Oct–Dec; Half-yearly = H1 Jan–Jun, H2 Jul–Dec; Yearly = Jan–Dec. Selectable years: 2000 … current year + 1. (Fiscal-year offset is not supported — OQ-5.)
- **BR-14** A period's totals are shown **only when every month in it has loaded**. Never show a partial sum as if it were the total.
- **BR-15** Dashboard: the current-month total may fetch if it is not cached (1 request). The Revenue-vs-Expenses trend is **cache-only**: it never causes a request; months that are not cached appear as gaps, never as zero.

---

## 4. Architecture

```
 Browser (single QueryClient = in-memory cache, cleared on logout/login)
 ┌────────────────────────────────────────────────────────────────────────┐
 │ Expenses page                                                          │
 │   period selector (type + year + value) ─► months[] + from/to          │
 │   ├─► N × month-summary queries   (shared building blocks)             │
 │   ├─► 1 list query over [from,to] (+ page, category)                   │
 │   └─► 0..1 "future probe" list query (only if period has future months)│
 │ Dashboard                                                              │
 │   ├─► current-month summary  (same cache entry; fetches only if absent)│
 │   └─► expenses trend: CACHE-ONLY reads of month entries (enabled:false)│
 │ Add form ─► guarded create ─► SCOPED invalidation                      │
 └───────────────────────────────┬────────────────────────────────────────┘
                                 │ fetch('/api/expenses…') credentials: include
 Next.js BFF (route handlers)    ▼
 ┌────────────────────────────────────────────────────────────────────────┐
 │ GET  /api/expenses                → owner check, allow-list params     │
 │ POST /api/expenses                → owner check, yup validate, strip   │
 │ GET  /api/expenses/monthly-summary→ owner check, validate month        │
 │ everything: Cache-Control: no-store, no cookies/tokens in responses    │
 └───────────────────────────────┬────────────────────────────────────────┘
                                 ▼
                         Laravel API (authoritative: JWT, gym scope, validation)
```

### 4.1 Period model and cache design

**Period** = `{ type: month | quarter | half | year, year, value }` (`value` = month 1–12, quarter 1–4, half 1–2; none for year).
It resolves to: the ordered list of `YYYY-MM` months, `from` (first day of first month), `to` (last day of last month).
URL: `?period=quarter&year=2026&value=4&category=rent&page=2`. Invalid values normalise to defaults (EC-R9).
Default = Monthly, current Cairo month.

**Key idea — monthly summaries are reusable building blocks.** Every period's KPIs and chart are composed from per-month cache entries.
Q4 ⊂ H2 ⊂ Year, and every month ⊂ any wider period, so widening or narrowing the period fetches **only the months not already cached**.
The Dashboard reads the same entries.

| Query | Key | Used by | staleTime | gcTime |
|---|---|---|---|---|
| Month summary (building block) | `['expenses','monthly-summary',{month:'YYYY-MM'}]` | Expenses page (every period type); Dashboard (current month, may fetch) and trend (**read-only**) | `Infinity` | **2 h** |
| List | `['expenses','list',{category?,from,to,page}]` (empty values removed) | Expenses page | `Infinity` | 30 min |
| Future probe | same list key shape: `from` = first day of the first future month of the period, `to` = period end, page 1; only `meta.total` is used | Expenses page, only when the period contains months after the current Cairo month | `Infinity` | 30 min |

**Composition rules**
- Period totals and per-category breakdown = **exact sum of the period's month entries in integer minor units** (never floats). Top category and shares derive from that sum (shares are display-only percentages).
- Months requested: all months of the period **up to and including the current Cairo month**. Months **after** it are requested only if the **future probe** says `meta.total > 0` (then all future months of the period are requested). Future-dated expenses are therefore never silently left out, and the common case ("this quarter / this year") does not pay for empty future months.
- If the *entire* period is in the future, the probe and the main list share the same key → one request.
- Summary fetches go through a small **concurrency cap (4 in flight)** so a Yearly view cannot burst 12 parallel calls at the backend. No automatic retries.
- Each month fails independently. If any month failed, the period shows an **incomplete** state with "Retry failed months" (only those months are re-requested) and **no totals** (BR-14).
- The table is one list request per page over `[from,to]`; the page size is the server's 15.
- Cache-only reads (dashboard trend): the same `queryOptions` with `enabled:false` give a *reactive* read of the cache (re-renders when an entry appears or changes), never start a fetch, and are not "active", so invalidation does not refetch them either. `getQueryData` is not used (it is not reactive).
- No cache persistence (no localStorage / IndexedDB). Entries disappear on reload, logout/login, or after `gcTime` with no observers.

**Request counts the design promises (nothing cached, Owner):**

| First view | Requests |
|---|---|
| Monthly, any month | 1 list + 1 summary = **2** |
| Quarterly, past quarter | 1 list + 3 summaries = **4** |
| Quarterly, current quarter (e.g. Q4 viewed in October) | 1 list + 1 summary (Oct) + 1 probe = **3** |
| Half-yearly, past half | 1 list + 6 = **7** |
| Yearly, past year | 1 list + 12 = **13** (once per session, then cached) |
| Yearly, current year (viewed in March) | 1 list + 3 summaries + 1 probe = **5** |
| Any month/period already cached | summaries: **0** (a different date range still needs its own list page) |

### 4.2 Flows

**First visit to Expenses (Monthly, current Cairo month, page 1):** 2 requests (`list` + `summary`). StrictMode double-mount is de-duplicated by Query.

**Leave and come back (within `gcTime`, no create in between):** 0 requests.

**Widen the period (e.g. Q4 → Year):** only the months not yet cached, plus one list for the new range.

**Dashboard:** current-month summary → cache hit = 0 requests, otherwise **1**. Trend → **0 requests always**; it renders the months that happen to be cached and shows gaps for the rest. Visiting the Expenses *Yearly* view first fills the trend as a side effect.

**Create expense (success):**
1. The guard allows one `POST /api/expenses`.
2. The affected month is taken from the **response's `expense_date`** (`YYYY-MM`, string slice — no timezone conversion).
3. Invalidate, **scoped**:
   - the summary entry of **that month only**,
   - the `list` root (all list/probe entries; only *active* ones refetch),
   - the `reports` root (financial summary includes `total_expenses`; only active ones refetch).
4. Expected network on a Yearly view after create: `POST` + 1 summary (that month) + 1 list (+ 1 probe if active). **Never 12 summaries.**
5. Entries that are inactive are marked invalid and refetch the next time something mounts them (so the dashboard shows the new total on next visit).

**Create expense (failure):** no cache change. `422` → field errors in the form. `401` → shared refresh + one replay (already in `httpClient`). No response / `502/503/504` → *unconfirmed* (EC-M4).

**Logout / login:** clear the whole QueryClient so another user or gym on the same tab can never see the previous cache.

### 4.3 Request de-duplication — four layers

| Layer | Mechanism | Covers |
|---|---|---|
| 1. UI | Submit button disabled/`loading` while pending; modal not closable while pending | Normal double-click |
| 2. Hook | **Synchronous `useRef` in-flight lock** inside the submit handler | Two clicks in the same tick, *before* React re-renders (state-based `isPending` is too late) |
| 3. Transport | Existing `runWithRequestDeduplication` (identical method+path+body share one promise) | Anything that slips past 1–2 |
| 4. Server | **Not available** — no idempotency key in the frozen contract | Residual risk documented in EC-M4 |

GET de-duplication is native to TanStack Query (same key in flight → one request).

---

## 5. Edge cases (EC)

**Cache / queries**
- **EC-C1** Page opened, left, reopened → 0 requests. Reopened after a create elsewhere → exactly the invalidated *active/mounting* queries refetch.
- **EC-C2** Dashboard and Expenses mount in the same tick → one summary request per month.
- **EC-C3** Month keys are always `YYYY-MM` from Cairo time; `"2026-1"` and `"2026-01"` must not create two entries.
- **EC-C4** Params with empty values (`category=''`, `page=1`) normalise so equivalent inputs share one entry.
- **EC-C5** Page open across midnight / month rollover: the selection does not silently change; "future" logic is recomputed on next render (acceptable; Refresh button exists).
- **EC-C6** Invalidated-but-inactive entries (e.g. last April) must refetch on next mount → never set `refetchOnMount:false` (F9).
- **EC-C7** Owner on two devices: the other device is stale until reload or "Refresh". Accepted (ADR-04).
- **EC-C8** Logout/user switch without reload → cache cleared; nobody sees the previous user's numbers.
- **EC-C9** `enabled:false` readers (dashboard trend) must not keep dead entries alive forever: entries are collected after `gcTime` once nothing observes them *and* the dashboard is unmounted.

**Periods (new)**
- **EC-R1** Boundaries: Q1 = Jan–Mar … Q4 = Oct–Dec; H1/H2; leap-year Feb (`2028-02-29`); `to` of Mar is `03-31`, `from` of Apr is `04-01` — a record dated on a boundary belongs to exactly one period.
- **EC-R2** Switching period type keeps the selected year and picks the sub-period that contains the previously selected month's first day (Month Oct → Quarter 4 → Half 2 → Year). Deterministic and unit-tested.
- **EC-R3** A selected year with no data → empty state and zero-filled chart. It still costs the month requests once (they are cached).
- **EC-R4** Future months: requested only if the probe finds future-dated expenses; after a create dated in the future, the probe is invalidated so the totals include it (EC-R8).
- **EC-R5** Partial failure: if some months fail, show "incomplete" with retry-failed-months and **no totals**; the table (its own query) may still show.
- **EC-R6** Retry re-requests only failed months; successful months are untouched.
- **EC-R7** Create dated **inside** the selected period → that month's summary + active list(s) refetch. Dated **outside** → toast says which month/period; those entries are invalidated for next view; a "go to that period" action is offered (EC-M6).
- **EC-R8** Create dated in a future month while viewing the current Yearly/Quarterly view → the probe is invalidated and refetched (it is active), and if it now reports > 0 the future months' summaries are fetched.
- **EC-R9** URL tampering: `period=foo`, `year=1800`, `year=2999`, `value=13`, `value=0`, `value=abc` → normalised to defaults / nearest valid; never forwarded to the backend. Years are limited to 2000 … current year + 1 (the same bounds as the form's date guard).
- **EC-R10** Category filter applies to the **table only**; KPIs/chart are period totals (labelled so). Selecting a category never causes summary requests.
- **EC-R11** The backend omits zero-spend categories per month; the union across months is zero-filled to the five categories. A category outside the five (should not happen) is grouped under `other`, never dropped.
- **EC-R12** The backend's per-category `total` strings must match a strict `digits[.1–2 digits]` pattern; a malformed value marks **that month as invalid data** (treated like a failed month), never `NaN` in the UI. `total_expenses` (a JSON float) is ignored for periods.
- **EC-R13** Concurrency/rate limiting: at most 4 summary requests in flight; a `429` is an error (no automatic retry) with a Retry button. A queued request cancelled by navigation must not start.
- **EC-R14** Cross-period reuse: Q4 view then Month Nov → 0 summary requests; Year then any Quarter → 0 summary requests, 1 list request (different date range).

**Mutation / duplicates**
- **EC-M1** Double/triple click on Save → exactly one `POST`.
- **EC-M2** Press Enter repeatedly → exactly one `POST`.
- **EC-M3** Two identical expenses created intentionally, the second after the first finished → two records. Only **concurrent identical** requests merge.
- **EC-M4** `POST` times out/network drops **after** the server committed (no idempotency key). Never auto-retry; show "We couldn't confirm the result — check the list before trying again"; refetch the list once. Treat network errors, timeouts and `502/503/504` as unconfirmed.
- **EC-M5** `422` → modal stays open, input kept, field errors shown.
- **EC-M6** Created expense falls outside the visible period → toast names the month; offer to jump there.
- **EC-M7** Modal closed/unmounted while in flight → blocked while pending; if it unmounts anyway the mutation still completes and invalidates (invalidation lives in the mutation, not the component).
- **EC-M8** `401` during create → one shared refresh then one replay; if refresh fails → login redirect (form data lost, acceptable).

**Pagination / filters**
- **EC-P1** `?page=99` beyond `last_page` → API returns empty `data`; clamp to `last_page` and fix the URL.
- **EC-P2** Changing period, year or category → reset page to 1.
- **EC-P3** Paging must not flash a full skeleton: keep previous rows (placeholder) with a subtle fetching indicator; disable pager buttons meanwhile.
- **EC-P4** Invalid `category`/`page` in the URL → ignored/normalised, never forwarded.
- **EC-P5** Sort order is not in the contract → render as returned; never re-sort client-side.
- **EC-P6** Empty period → friendly empty state (not an error).

**Money / dates / timezone**
- **EC-D1** API amounts are strings; display with exactly 2 decimals; sums only via integer minor units.
- **EC-D2** Input like `1,000`, `1e3`, `0.001`, `-5`, `0`, `10000000.01`, empty → rejected with a clear message (max 2 decimals). Arabic-Indic digits: converted or rejected consistently (decided in Prompt 2).
- **EC-D3** Default date = today in Cairo, not UTC.
- **EC-D4** `2026-02-30` must be rejected (real calendar date).
- **EC-D5** Sums such as `0.10 + 0.20` must equal `0.30`; large totals (e.g. `9,999,999.99 × 12`) stay exact.

**Auth / roles**
- **EC-A1** Receptionist deep-links to `/dashboard/expenses` → `RoleGuard` redirects, **no** expenses request (queries enabled only for owner + auth ready).
- **EC-A2** The `user` cookie is not HttpOnly and can be forged: it is a UX hint only; BFF re-checks, Laravel enforces from the JWT.
- **EC-A3** Dashboard expense widgets and trend for a Receptionist: not rendered, queries disabled.
- **EC-A4** `403` from the API → "no permission" state, no retry loop.

**Dashboard (new)**
- **EC-H1** Trend months not in cache are **gaps** (explicitly "not loaded"), never zero.
- **EC-H2** Revenue and net profit are **not available** from any cache today: the Reports feature is still mock and nothing fetches revenue per month. The trend shows the expenses series only; revenue/net profit are omitted (not faked) until Reports caches month-aligned financial summaries (OQ-7).
- **EC-H3** If the Owner never opens Expenses, the trend will be mostly gaps. That is inherent in "no extra requests"; the empty hint says where the data comes from. An opt-in "load trend" button is possible later but is **not** built by default.
- **EC-H4** The Expenses page refetching a month updates the dashboard reactively; the dashboard shows previous values until the new data arrives (no flash of zero).

**UI states**
- **EC-U1** Loading: skeleton on first load only. Error: message + Retry. Empty: guided state. Disabled: submit disabled when invalid/pending.
- **EC-U2** RTL: pager, table alignment, Arabic digits, currency symbol, period selector order.
- **EC-U3** Very long `notes` → truncate with tooltip.
- **EC-U4** Each panel (KPIs/chart, table, dashboard widget) has its own error/retry; one failure must not blank the page.

---

## 6. Security (SEC)

| ID | Threat | Mitigation | Where |
|---|---|---|---|
| SEC-1 | Receptionist/other role reaching financial data | Owner-only at 4 layers: `RoleGuard` → query `enabled` → BFF `requireRole(['owner'])` (no backend call on 403) → Laravel JWT | page, hooks, BFF |
| SEC-2 | Cross-tenant data (IDOR / body tampering with `gym_id`) | Never send `gym_id`; BFF `stripUnknown` removes it; Laravel assigns it from JWT | BFF schema |
| SEC-3 | Query-parameter pollution / unexpected params forwarded | BFF **allow-lists** `category, from, to, page` (and `month`), validates formats, drops everything else. Today `proxyBackendRequest` forwards the raw `search` string — add an additive `search` override option | BFF + `api-client.ts` |
| SEC-4 | Malformed / oversized / wrong-type POST body | yup schema (`category` enum, `amount` number > 0 ≤ 2dp and ≤ cap, `expense_date` real date, `notes` ≤ 500, unknown keys stripped); BFF returns the same 422 shape as Laravel | BFF |
| SEC-5 | Stored XSS through `notes` | Render as text only (React escaping); never `dangerouslySetInnerHTML`; no HTML in tooltips | table |
| SEC-6 | Financial data left in the browser | No `localStorage`/`IndexedDB`/persisted query cache; purge legacy `gym_expenses` key once; `Cache-Control: no-store` on expense BFF responses | hooks, BFF |
| SEC-7 | Previous user's data visible after switching accounts | Clear the QueryClient on logout **and login** | `AuthProvider` |
| SEC-8 | Token leakage | Tokens stay HttpOnly; nothing in query keys, logs, URLs, or `console.error` output of request bodies | all |
| SEC-9 | CSRF on create | Cookies are `SameSite=Lax`; mutations are JSON `POST` with `Content-Type: application/json` (not a "simple" cross-site form request). Do not add GET endpoints that mutate | BFF |
| SEC-10 | Unsupported verbs exposed through the catch-all (`PUT/DELETE /api/expenses/8`) | Add an explicit `/api/expenses/[id]` handler returning **405** for all methods (the catch-all would otherwise forward them) | BFF |
| SEC-11 | Duplicate financial records (integrity) | §4.3 four layers + EC-M4 | hook, transport |
| SEC-12 | Sensitive error detail leaking to the UI | Show `errors` / `message` from our BFF/Laravel only; never raw stack traces or upstream URLs; generic fallback message | `getApiErrorMessage` |
| SEC-13 | Client-side limits mistaken for security | Treat all client validation as UX; BFF + Laravel are authoritative | docs |
| SEC-14 | Request amplification: a Yearly view fans out to ≤ 12 summary calls | Concurrency cap of 4, no automatic retries, no polling, only needed months (future months only if the probe proves they exist), 429 surfaced to the user. Backend rate limiting remains the real control | data layer |
| SEC-15 | Cache-only dashboard reads leaking data to the wrong role | Data exists in cache only if an Owner fetched it; the widget/trend is not rendered and queries are disabled for non-owners; cache wiped on logout/login | dashboard, auth |
| SEC-16 | Crafted period params causing odd backend ranges | Period → `from/to/month` is derived in code from a validated period; the BFF independently validates every param it forwards | util + BFF |

---

## 7. Acceptance criteria (AC) — for the AI and for QA

Format: Given / When / Then. "Requests" means network calls visible in DevTools to `/api/expenses*`.

### Data loading & cache
- **AC-01** Given an Owner with nothing cached, when they open Expenses (default Monthly, current Cairo month), then exactly **2** GET requests occur: `list` and `monthly-summary`.
- **AC-02** Given Expenses has loaded, when the Owner navigates away and returns (no create in between), then **0** requests occur and data shows instantly, with no skeleton.
- **AC-03** Given the Dashboard current-month widget and the Expenses page for the same month, when both are opened in either order, then that month's `monthly-summary` is requested **exactly once**.
- **AC-04** Given a month or period whose months are all cached, then **0** summary requests occur; a new month costs exactly 1 summary.
- **AC-05** Given a category or page change not yet visited, then exactly **1** list request occurs and **no** summary is requested.
- **AC-06** Window focus, tab switch and network reconnect trigger **0** expense requests.

### Periods
- **AC-26** Given nothing cached, when the Owner selects a **past Quarter**, then exactly 1 list + **3** summary requests occur and the KPI total/category breakdown equal the exact decimal sum of those 3 months.
- **AC-27** Given that quarter is cached, when the Owner selects **Month** inside it, then **0** summary requests occur (1 list request for the new date range).
- **AC-28** Given Quarter Q3 is cached, when the Owner selects **Half-yearly H2** of the same year, then only the **3 missing** months are requested (+ 1 list).
- **AC-29** Given the **current year**, when the Owner opens **Yearly**, then summaries are requested only for months ≤ the current Cairo month, plus exactly **1 future probe**; if the probe's `meta.total` is 0 no future month is requested, otherwise the future months of the period are requested.
- **AC-30** Given any month of a period fails, then **no totals** are shown, an "incomplete" state with "Retry failed months" appears, and Retry re-requests **only** the failed months.
- **AC-31** Money sums are exact: `0.10 + 0.20 = 0.30`, large values stay exact, a malformed amount string marks that month invalid (never `NaN`).
- **AC-32** At most **4** summary requests are in flight at any time (Yearly past year with nothing cached).
- **AC-33** Given a period change, then the table's `from/to` equal the period bounds, the page resets to 1, and the URL (`period, year, value, category, page`) round-trips; invalid URL values fall back to defaults (EC-R9).
- **AC-34** Boundary tests pass: Q1/Q2/Q3/Q4, H1/H2, leap-year February, Dec 31 / Jan 1, year bounds 2000 … current + 1.

### Create & invalidation
- **AC-07** Given a valid form, when Save is clicked **N ≥ 2** times quickly or Enter is pressed repeatedly, then exactly **1** `POST /api/expenses` is sent.
- **AC-08** Given a successful create while on a **Yearly** view, then after the `POST` only these requests occur: the summary of the **affected month** (if it is in the active period), the active list page (+ the probe if active) — **never all 12 months**, and **0** requests to `/dashboard/stats`, `/members`, `/plans`, `/subscriptions`. On a Monthly view: `POST` + 1 list + 1 summary.
- **AC-09** Given a successful create, then table and KPIs/chart show the new data without a reload, and the toast names the month it was saved to (and offers to jump if it is outside the period).
- **AC-10** Given a `422`, then the modal stays open, input is preserved, field errors show, and the cache is **unchanged** (0 refetches).
- **AC-11** Given no response / `502/503/504`, then no automatic retry occurs, the "couldn't confirm" message shows, and the list is refetched once.
- **AC-12** Given a create succeeded while the Dashboard was not mounted, then opening the Dashboard performs **1** current-month summary request (invalidated → refetch on mount) and shows the new total.
- **AC-35** Given a create dated in a **future** month while viewing the current year, then the probe is refetched and, if it now reports > 0, the future months are fetched so totals include the new expense.

### Dashboard
- **AC-36** Given nothing cached, the Dashboard performs **at most 1** expense request (current-month summary); given it is cached, **0**. The trend causes **0** requests in every case (verified by counting).
- **AC-37** Given the Owner opened Expenses **Yearly** first, then the Dashboard trend shows the expenses series for the cached months with **0** requests; uncached months show as **gaps**, not zeros.
- **AC-38** Given a Receptionist, then the widget and trend are absent and **0** expense requests occur (also AC-13).
- **AC-39** The trend never invents revenue or net profit: those series are omitted while no cached source exists.

### Security & roles
- **AC-13** Given a Receptionist, then **no** expense request is ever sent (Expenses route redirected; dashboard widget absent).
- **AC-14** `GET /api/expenses?category=x&evil=1&page=abc` is rejected (422) or has the bad params dropped, and bad values **never** reach Laravel. Invalid `from/to` (not real dates, `from > to`) are rejected the same way.
- **AC-15** `POST /api/expenses` with `gym_id`, extra keys, negative/zero amount, 3-decimal amount, invalid date or unknown category returns 422 from the BFF without calling Laravel (extra keys stripped when the rest is valid).
- **AC-16** `PUT`/`DELETE`/`PATCH /api/expenses/:id` return 405.
- **AC-17** After logout (and after login), the `queryClient` holds **0** expense queries; no `gym_expenses` key remains in localStorage.
- **AC-18** Expense BFF responses carry `Cache-Control: no-store`.

### Correctness & UX
- **AC-19** Money shows with exactly 2 decimals in LTR and RTL; the only client arithmetic on money is exact integer minor-unit addition.
- **AC-20** Default expense date and "current month" follow Africa/Cairo (tested with a clock at 23:30 UTC and 00:30 Cairo).
- **AC-21** `category` and `page` round-trip through the URL; invalid values fall back to defaults; changing period/year/category resets `page`.
- **AC-22** The pager never shows a page beyond `meta.last_page`; `?page=99` self-corrects.
- **AC-23** Loading / Error(+Retry) / Empty / Disabled states exist for the KPI/chart panel, the list and the dashboard widget; RTL and dark mode verified.
- **AC-24** Removed features (title/vendor/receipt/type/search/page-size/edit/delete/demo toggle/fake trend/old period presets) are gone from UI, types, i18n usage and payloads; the `gym_expenses` code path is deleted.
- **AC-25** `npm run lint` and `next build` pass; the tests listed in the prompts pass.

---

## 8. User stories

**Owner**
- **US-1** As an Owner, I want to see how much I spent in the selected period and in which categories, so I can control costs. *(AC-01, 19, 23, 26)*
- **US-2** As an Owner, I want to record an expense (category, amount, date, notes) quickly, so my books stay current. *(AC-07, 09, 10)*
- **US-3** As an Owner, I want to filter by category and page through the period's expenses, so I can audit spending. *(AC-05, 21, 22, 33)*
- **US-4** As an Owner, I want the page to open instantly when I come back to it. *(AC-02, 06)*
- **US-5** As an Owner, I want protection from recording the same expense twice by double-clicking. *(AC-07; EC-M4)*
- **US-6** As an Owner, I want my dashboard to show this month's expense total without extra loading. *(AC-03, 12, 36)*
- **US-7** As an Owner, I want clear, translated errors and a way to retry. *(AC-10, 11, 23, 30)*
- **US-12** As an Owner, I want to view expenses **monthly, quarterly, half-yearly or yearly for any year**, so I can compare periods. *(AC-26..29, 33, 34)*
- **US-13** As an Owner, I want period totals to be exactly correct (to the piastre) and never shown half-loaded. *(AC-30, 31)*
- **US-14** As an Owner, I want the dashboard expenses trend to use data I have already loaded rather than generating more backend traffic. *(AC-36, 37, 39)*

**Receptionist**
- **US-8** As a Receptionist, I must never see or trigger financial expense data. *(AC-13, 38)*

**Developer / maintainer**
- **US-9** As a developer, I want one `queryOptions` factory per query so every consumer shares the same key and cache rules. *(AC-03, 04)*
- **US-10** As a developer, I want the BFF to validate and authorise before calling Laravel. *(AC-14–16)*
- **US-11** As a security reviewer, I want no financial data persisted in the browser and the cache wiped on session change. *(AC-17, 18)*
- **US-15** As a maintainer, I want a bounded request budget per view (documented in §4.1) so backend traffic stays predictable. *(AC-29, 32)*

---

## 9. Open questions, assumptions & gaps (no action in this task)

**Resolved by the owner (2026-12-01)**
- OQ-1 *Period filter* → Monthly / Quarterly / Half-yearly / Yearly + selected year (ADR-17).
- OQ-4 *Dashboard trend* → allowed, but **no extra backend requests**; cache-only (ADR-18).

| ID | Item | Default taken |
|---|---|---|
| OQ-2 | Sort order of the list isn't specified. | Render as returned. |
| OQ-3 | Real "vs last month" delta. | Not built (the previous month's entry could supply it from cache later at 0 cost if it is cached). |
| OQ-5 | Fiscal year / quarters that don't start in January. | Calendar periods only. |
| OQ-6 | Are future-dated expenses legitimate (prepaid rent)? The API allows them. | Yes; handled by the future probe (ADR-19). If the business forbids them, the probe can be removed and future months skipped entirely. |
| OQ-7 | Revenue/net-profit for the dashboard trend. Nothing in the cache provides them (Reports and revenue are mock). | Trend shows expenses only. Needs the Reports feature to cache **month-aligned** `financial-summary` entries (`from` = first day, `to` = last day of a month, same param shape) — a request for the Reports owner, not done here. |
| OQ-8 | Summary `gcTime` of 2 h and no time-based refresh. | Tunable constant; "Refresh" button is the manual escape hatch. |
| OQ-9 | First view of a full past year costs 13 requests (once per session). | Accepted trade-off for category breakdown + dashboard reuse. Cheaper alternative (total only via `financial-summary`, 1 request) rejected in ADR-17. |
| GAP-1 | Contract has **no update/delete** though `Documentation.md` requires "edit, delete". | Not built. Ask backend. |
| GAP-2 | No `Idempotency-Key` for `POST /expenses` (attendance has `local_id`). | Four-layer client mitigation; ask backend. |
| GAP-3 | UI wanted `title/vendor/receipt_number/type`. | Dropped. Ask product → contract change. |
| GAP-4 | `notes` max length "per StoreExpenseRequest" is unspecified. | Client/BFF cap 500; backend authoritative. |
| GAP-5 | No multi-month or per-period category summary endpoint. | Composed from monthly summaries; a backend range-summary endpoint would reduce Yearly from 13 requests to 2. Ask backend (optional). |