

## Prompt 0 — Shared context and ground rules (paste first, keep for every session)

```
You are a senior frontend engineer at an international software company working on the
"Gym Management System" frontend (Next.js 16 App Router, React 19, TanStack Query v5, Mantine,
React Hook Form + yup, i18next with Arabic/RTL, chart.js, Tailwind 4). The browser talks only to
Next.js route handlers under src/app/api (a BFF); those forward to a Laravel API. Auth tokens are
HttpOnly cookies.

Your task, across several prompts, is to connect the Expenses feature to the real API.

READ FIRST, before touching anything:
- docs/expenses/01-SYSTEM-DESIGN.md  (analysis, contract, business rules, edge cases, security,
  acceptance criteria AC-xx, user stories)
- docs/expenses/02-DECISIONS-AND-IMPLEMENTATION-LOG.md  (ADR-01..16 are binding decisions;
  you append to Part B as you work)
- The existing code you will build on: src/shared/api/{httpClient,queryClient,queryKeys,
  requestDeduplication}.ts, src/features/expenses/**, src/features/plans/** (the reference
  pattern for api/hooks/validation/types and for BFF routes), src/app/api/plans/**,
  src/server/**, src/features/auth/**.

NON-NEGOTIABLE RULES
1. The API contract (section 8 of API_Documentation.pdf) is frozen. Never invent fields,
   endpoints, query params or behaviours. Where the UI and the contract disagree, the contract wins.
2. The code is the source of truth. README.md and DEVELOPER_GUIDE.md still describe RTK Query and
   src/Service/...; ignore those parts. Do not introduce Redux/RTK.
3. Follow ADR-01..16. If you believe one is wrong, STOP and ask, or record an
   "ADR-xx (deviation)" entry with your reasoning. Never deviate silently.
4. Do not change unrelated features (members, plans, subscriptions, attendance, staff, store,
   equipment, reminders). Touch shared files only with small, additive, backward-compatible edits,
   and say exactly what you touched and why.
5. Do not upgrade, remove or replace existing dependencies. Add only what the prompt names.
6. Do not run git commit/push/branch commands. Do not create or commit secrets or .env files with
   real values.
7. Match existing conventions: folder layout like src/features/plans, i18n keys in BOTH
   src/shared/i18n/locales/en.json and ar.json, dark + light mode, RTL, Mantine components,
   existing toast API, 4-space indentation, absolute "@/..." imports, lowercase paths.
8. Security first: owner-only data, no financial data in browser storage, never log request
   bodies or tokens, treat client validation as UX only.
9. Be honest in reports: only say a command or test ran if it ran, and paste the key result.
   If something is ambiguous or blocked, stop and ask one precise question instead of guessing.
10. Keep changes minimal and focused. No speculative abstractions, no gold-plating, no TODO
    placeholders left behind, no dead code, no commented-out code.

OUTPUT FORMAT FOR EVERY PROMPT
- Before coding: a short plan (files to create/modify/delete, risks).
- After coding: append an entry to Part B of the implementation log using its template, then
  summarise in <= 15 lines: what changed, which AC-xx are covered and how they were verified,
  anything you did not do, any question for me.
Reply "understood" and list the 5 rules you consider most important for this task. Do not write
code yet.
```

---

## Prompt 1 — Project initialisation and baseline

```
Goal: make the repo ready for this feature and record a trustworthy baseline. Do NOT change any
feature behaviour in this step.

Context: TanStack Query v5 is already installed and mounted (src/shared/components/Providers.tsx,
src/shared/api/queryClient.ts). It does NOT need to be installed or re-initialised. The repo has no
test runner (lint is oxlint). The BFF returns 503 unless GYM_API_BASE_URL is set.

Tasks:
1. Verify the environment: Node >= 20.9, clean install from the lockfile. Run the existing lint and
   a production build NOW and record the results as the baseline (including any pre-existing
   failures, so we can tell later what is ours and what was already broken). Do not "fix" unrelated
   pre-existing problems; list them.
2. Document the required local env var (GYM_API_BASE_URL, pointing at the upstream Laravel API, not
   at this app) in the log. Do not create a .env file with values; .gitignore already ignores env files.
3. Add dev-only tooling (devDependencies only): Vitest, React Testing Library (+ jest-dom, user-event),
   jsdom, the React plugin for Vitest, MSW, and @tanstack/react-query-devtools. Use versions
   compatible with the installed React 19 / Next 16 / TanStack Query; do not bump existing packages.
4. Configure Vitest: jsdom environment, the "@/..." path alias identical to tsconfig, a setup file
   that loads jest-dom and starts/stops/resets an MSW server around tests. Server-only modules
   import "server-only" and next/headers; make tests able to import them (stub the "server-only"
   module and make next/headers cookie access mockable per test). Add an npm "test" script (single
   run) and a "test:watch" script.
5. Mount the React Query Devtools in Providers.tsx for development only (must not render or ship
   in production builds). This is the only app-code edit allowed in this step.
6. Write one trivial smoke test to prove the harness works (e.g. the existing
   runWithRequestDeduplication shares one promise for two identical concurrent calls), run it.
7. Create docs/expenses/ if absent and confirm the three pack files are there.

Acceptance: lint and build results are identical to the baseline you recorded (except for
the Devtools line); npm test passes; production bundle does not include devtools code (state how
you checked); nothing else changed.

Report: baseline results, packages added with versions, files created/modified, how you verified.
```

---

## Prompt 2 — Foundations: types, Cairo dates, params, validation, money

```
Goal: build the small, pure, well-tested building blocks that every later step depends on. No UI,
no network in this step.

Read: 01-SYSTEM-DESIGN.md sections 2, 3, 5 (EC-C3/C4/D1–D6/P4), ADR-09, ADR-11, ADR-12, and the
plans feature's validation/types files for the house style.

Create under src/features/expenses/:
A. types — the real contract shapes only: Expense (id, gym_id, category, amount as string,
   expense_date, notes nullable, created_at, updated_at), the five-category union, list response
   (data array + links + meta + success/message), create response, monthly-summary response
   (month, total_expenses as number, categories with string totals), create input
   (category, amount number, expense_date, notes optional). No title/vendor/receipt/type anywhere.
B. A date utility module for the gym's timezone "Africa/Cairo": today's date as YYYY-MM-DD, current
   month as YYYY-MM, first/last day of a given month, strict "is this a real calendar date" and "is
   this a valid month" checks, and a way to inject "now" so tests can control the clock. Prefer
   Intl with an explicit timeZone over adding a date library plugin; justify if you choose otherwise.
   Never use toISOString()/UTC for business dates.
C. Query-parameter normalisation: from raw/URL values produce the clean list params
   (category only if one of the five; from/to only if real dates and from <= to; page only if a
   positive integer, otherwise omitted/1) and the clean month. Output must be deterministic so
   equivalent inputs produce equal objects (EC-C3, EC-C4, EC-P4). Invalid values fall back to
   defaults and are never passed on.
D. A yup validation schema module shared by the form and the BFF (same pattern as plans), with
   i18n-key messages under a new "finance.errors" namespace:
   - base schema (used by BFF): category enum; amount a number > 0 with at most 2 decimals and an
     upper cap of 10,000,000; expense_date strict YYYY-MM-DD AND a real calendar date; notes
     optional, trimmed, max 500, empty -> omitted; unknown keys stripped (gym_id must never survive).
   - form schema extends it with UX-only guards (date not before year 2000, not more than 1 year
     ahead) and accepts the amount as the text the user typed. Reject: empty, 0, negative, 3+ decimals,
     "1,000", "1e3", letters, and Arabic-Indic digits unless you explicitly convert them (decide,
     document, and test).
   - month and list-param schemas for the BFF if you prefer yup for those too.
E. Money formatting helpers for expenses: always exactly 2 fraction digits, EGP, correct for en and
   ar locales (Arabic digits in RTL). Do NOT modify the shared formatCurrency (other features rely
   on its 0-decimal output); create an expenses-specific helper or an additive option.
   Provide a helper to compare/rank category totals that does comparison only, and a display-only
   percentage helper; no helper may add money values.

Unit tests (Vitest) for B, C, D, E covering every edge case listed above, including: clock at
23:30 UTC vs 00:30 Cairo, month boundaries (Feb, leap year), 2026-02-30, 2026-13 month, page "abc",
"-1", "0", "2.5", from > to, category "rent " (whitespace) and "RENT", amount strings listed above.

Acceptance: AC-19 (formatting), AC-20 (Cairo), AC-21/EC-P4 (normalisation), AC-15 (schema
accepts/rejects as specified). All new tests pass; lint passes. No existing file behaviour changed.

Report: files, the exact accept/reject table you implemented for amounts, decisions about
Arabic digits, and tests added.
```

---

## Prompt 3 — BFF routes and security hardening

```
Goal: expose the three allowed expense endpoints through the BFF with role checks, strict validation
and parameter allow-listing, following the pattern of src/app/api/plans. Do not call Laravel for
requests we can reject.

Read: 01-SYSTEM-DESIGN.md section 2 (contract), section 6 (SEC-1..13), AC-14..18, ADR-07;
src/app/api/plans/**, src/server/backend/api-client.ts, src/server/auth/*, src/server/validation/*.

Tasks:
1. Extend proxyBackendRequest with ONE small additive, backward-compatible option that lets a
   caller supply the exact query string to forward instead of the raw incoming one. All existing
   callers must behave exactly as before (prove with a test).
2. Create the route for the list and create endpoints:
   - GET: owner-only (early 403 without calling the backend); allow-list category, from, to, page
     only; validate with the Prompt 2 normalisation/schema; invalid input -> 422 in the same body
     shape as the backend/validateRequest helper (success:false, message, errors); never forward
     unknown params.
   - POST: owner-only; validate body with the base schema; strip unknown keys (gym_id must never be
     forwarded); forward the cleaned body only.
3. Create the monthly-summary route: owner-only; month required and valid (YYYY-MM, real month);
   forward only that param.
4. Create a handler for /api/expenses/[id] that answers 405 (with an Allow header of nothing
   useful, i.e. no supported methods) for every method, so PUT/PATCH/DELETE are never forwarded by
   the generic catch-all route. Also make sure unsupported methods on the two routes above return 405.
5. On all expense responses set Cache-Control: no-store (the proxy currently forwards the upstream
   header; make sure our own 4xx responses also carry it).
6. Error behaviour: pass through upstream status and JSON body untouched for 401/403/422/5xx so the
   existing httpClient 401-refresh flow and getApiErrorMessage keep working. Never leak stack traces,
   upstream URLs or tokens. Do not log request bodies.
7. Do not add business logic, caching, or retries in the BFF.

Tests (call the exported GET/POST/etc. with real Request objects and a mocked global fetch + mocked
session cookie): receptionist -> 403 and fetch NOT called; owner valid -> forwarded path+query
exactly as expected; evil params dropped; page=abc -> 422 and fetch not called; POST with gym_id,
extra keys, 0/negative/3-decimal amount, bad date, unknown category -> 422 (or stripped when the rest
is valid) and fetch not called; PUT/DELETE/PATCH on /[id] -> 405; Cache-Control present; existing
plans route behaviour unchanged.

Acceptance: AC-13 (server half), AC-14, AC-15, AC-16, AC-18; SEC-1..4, 9, 10, 12.

Report: routes added, the exact allow-list, what the 422 body looks like, tests added, and any place
where Next's route precedence surprised you.
```

---

## Prompt 4 — Data layer: shared queryOptions, hooks, cache rules, invalidation, session wipe

```
Goal: implement the TanStack Query layer so that (a) nothing is refetched unnecessarily, (b) the
Dashboard can reuse the same cache entry, (c) the cache is refreshed only after a successful create,
and (d) duplicate submissions send one request. No visual changes in this step.

Read: 01-SYSTEM-DESIGN.md sections 4, 5, 7; ADR-02, 03, 04, 05, 06, 13, 14; F8, F9;
src/features/expenses/api/expensesQueries.ts (stub), src/features/plans/{api,hooks}/*,
src/shared/api/*, src/features/auth/{context/AuthProvider,hooks/usePermissions}.tsx.

Tasks:
1. Rewrite src/features/expenses/api/expensesQueries.ts:
   - Two exported queryOptions factories, the ONLY place keys and cache options are defined:
     monthly summary (key = ['expenses','monthly-summary',{month}]) and list (key =
     ['expenses','list', normalised params]). Keys built from the normalised params so equivalent
     inputs share one entry. Both: staleTime Infinity, gcTime 30 minutes, and NOT refetchOnMount:false
     (leave it at the default; explain in a comment why, in one line, referencing the invalidation
     behaviour). Do not copy the members query options.
   - List uses keep-previous-data behaviour for paging (placeholder only; must not write to cache).
   - Keep the raw server response in the cache; derive view data with `select`. The summary select
     normalises: total as given by the backend, categories zero-filled to all five categories
     (EC-D5), category totals kept as strings (EC-D6). The list select returns items plus pagination
     meta (do NOT drop meta; do NOT reuse the members `toList` helper blindly — this response has
     the array at top-level `data`).
   - Export thin hooks for both that accept an `enabled` flag.
2. Permission: add a "viewExpenses" (owner) entry to the PERMISSIONS map in usePermissions, and make
   the expense hooks' `enabled` default to "auth ready AND owner" so a receptionist can never trigger
   a request (EC-A1/A3, BR-1, AC-13).
3. Create-expense mutation (hook in src/features/expenses/hooks):
   - mutationFn posts the cleaned input through apiRequest (which already dedupes identical in-flight
     non-GET calls — rely on it, do not rebuild it).
   - A SYNCHRONOUS in-flight lock (a ref, not React state) in the function exposed to callers, so a
     second call in the same tick returns the first call's promise or is ignored — exactly one POST
     (ADR-06, EC-M1/M2). The lock is released in finally.
   - Cache invalidation lives INSIDE the mutation options (not in a component) so it still happens if
     the modal unmounts (EC-M7). On success: invalidate the ['expenses'] root and the ['reports'] root,
     refetching ONLY active queries. Do NOT invalidate dashboard stats, members, plans or
     subscriptions (ADR-13). Return the invalidation promise so callers can await a settled cache.
   - No automatic retry (ADR-14). Classify failures for the UI: validation (422), auth/permission
     (401 after refresh/403), definite server rejection, and "unconfirmed" = network error/timeout or
     502/503/504 (EC-M4). On "unconfirmed", refetch the list once (active only) and surface the
     classification to the caller.
4. A composite screen-facing hook that combines month, category, page, the two queries and the
   mutation, plus an explicit `refresh` that invalidates active expense queries (used by a Refresh
   button). Keep UI state (modal open/close) out of this hook.
5. Session safety: clear the entire QueryClient on login as well as logout in AuthProvider
   (logout already removes queries) — SEC-7/EC-C8. Also remove the legacy 'gym_expenses'
   localStorage key once (SEC-6), guarded for SSR, in a place that runs on the client at app start or
   when the Expenses screen first mounts; choose one and justify.
6. Delete the now-unused old stub exports/keys; keep `expenseKeys` only if something still needs it.

Tests (real QueryClient + MSW hit counters; simulate navigation by unmounting and remounting
consumers):
- first mount of list+summary = exactly 2 requests; unmount, remount => 0 more (AC-01/02).
- two consumers of the same summary mounted together => 1 request (AC-03).
- new page / category => exactly 1 list request, summary untouched (AC-05).
- revisit an already-fetched month => 0 requests (AC-04).
- focus/online events => 0 requests (AC-06).
- create success while list+summary active => POST, then exactly 1 list GET and 1 summary GET and 0
  other requests (AC-08).
- create success while the summary is inactive => no immediate request; mounting it later fetches
  once (AC-12, EC-C6) — this test is the guard against the refetchOnMount pitfall.
- 5 rapid synchronous submit calls => exactly 1 POST (AC-07), and a later separate submit after
  completion => a second POST (EC-M3).
- 422 => no invalidation, input preserved by the caller (AC-10); network error => no retry, one list
  refetch, "unconfirmed" classification (AC-11).
- receptionist => zero requests (AC-13); login/logout => zero expense queries left (AC-17).

Acceptance: the AC listed above, ADR-02..06/13/14 honoured, lint + tests pass.

Report: the final key shapes, cache options table, how the in-flight lock behaves for callers,
files touched (including AuthProvider and usePermissions edits), and test names mapped to AC ids.
```

---

## Prompt 5 — Expenses screen: real data, month-scoped, server pagination

```
Goal: replace the mock/localStorage screen logic with the Prompt 4 hooks and remove every control
the contract cannot support. Do not rewrite the visual design language; reuse existing components.

Read: 01-SYSTEM-DESIGN.md sections 2 (UI<->contract gap table), 3 (BR-8, BR-9), 5 (EC-P*, EC-U*),
ADR-08/09/10; all files under src/features/expenses/screens/Expenses/**, shared Tables/Pagination,
shared/utils/useUrlPagination, shared/hooks/useSearchParams.

Tasks:
1. State in the URL: ?month=YYYY-MM (default current Cairo month), ?category=..., ?page=N, using the
   existing URL hooks and the Prompt 2 normalisation. Changing month or category resets page. Invalid
   URL values silently normalise (EC-P4). Page beyond meta.last_page self-corrects (EC-P1).
2. Data: month -> summary query and list query (from/to = month bounds, plus category and page).
   Skeleton only on the very first load of a given key; paging/filter changes keep previous rows and
   show a subtle fetching indicator, and pager buttons are disabled while showing placeholder data
   (EC-P3). The summary and the list each have their own loading, error(+Retry) and empty states
   (EC-U1, EC-U4). Empty month = guided empty state with the Add action and a zero-filled chart (EC-P6).
3. KPI cards: replace the four mock cards with two truthful ones from the summary — month total,
   and top category (name, amount, share %). Remove the fixed/variable cards and the fake
   "-4.0% vs last month" badge. Amounts via the 2-decimal money helper. Layout adjusts cleanly for
   two cards in LTR/RTL.
4. Doughnut chart: feed it from the summary categories (zero-filled), not from the visible rows.
5. Filters card: month picker + category select + Clear. Remove search, fixed/variable, period
   presets, and the page-size selector. Category filter affects the table only; label KPI/chart as
   "month" scoped so users are not confused.
6. Table: columns = category, notes, date, amount. Remove the actions column and the edit/delete
   components, delete confirm modal wiring, and handlers. Render rows in server order (EC-P5). Notes
   as plain text only, truncated with a tooltip (SEC-5, EC-U3). Footer uses meta.total and meta.per_page.
7. Header: remove the demo "test empty state" toggle; keep the Add button; add a Refresh button that
   calls the explicit refresh from Prompt 4 (disabled while fetching).
8. Delete the dead code: the old screen hook with localStorage, mock data usage, hard-coded dates,
   unused constants/components (title/vendor/receipt/type, search, period presets, page-size). Keep
   category constants/colors that are still used. Remove now-unused i18n keys ONLY if they are unused
   across the whole app (grep first); add new keys to en.json AND ar.json.
9. Verify both routes that render this screen — src/app/(dashboard)/expenses/page.tsx and
   src/app/dashboard/expenses/page.tsx — are wrapped in the owner RoleGuard; fix if one is not (EC-A1).
10. Accessibility/RTL: pager, table alignment, numbers, dark mode, focus order, aria-labels on icon-only
    buttons.

Acceptance: AC-01..06, AC-13 (page level), AC-19, AC-21..24 (UI part). Manually verify with the
browser Network tab against a real or mocked backend and describe the exact steps and counts you
observed (first load = 2 requests; leave/return = 0; new category = 1; new month = 2).

Report: files created/modified/deleted, i18n keys added/removed, screenshots description for LTR/RTL +
dark/light if you can run the app, and anything in the UI you were unsure the product wants.
```

---

## Prompt 6 — Add-expense form and duplicate-click protection

```
Goal: make "Record expense" real, safe and duplicate-proof.

Read: 01-SYSTEM-DESIGN.md sections 4.3, 5 (EC-M1..M8, EC-D2..D4), 6 (SEC-4, 5, 9, 11, 12); ADR-06, 14;
the Prompt 4 mutation hook; shared DynamicForm/DynamicFormModal; the plans form
(src/features/plans/screens/usePlanForm.tsx) as the reference for submit/error handling.

Tasks:
1. Rewrite the expense form to exactly the contract fields: category, amount, expense date, notes.
   Remove title, vendor, receipt number, nature/type, and the edit mode. Keep modal visuals, icons,
   i18n, RTL, dark mode.
2. Use the Prompt 2 form schema. Default date = today in Cairo (EC-D3). Amount input: text with decimal
   input mode; accept the formats you decided in Prompt 2; send a number to the API only after validation.
3. Submit path: the form calls only the guarded submit function from Prompt 4 (never the raw mutation).
   While pending: submit button in loading state and disabled, cancel disabled, modal cannot be closed by
   Esc/overlay/close button (the shared modal already supports this via isLoading — wire it to the real
   pending state). Pressing Enter repeatedly must not submit twice (EC-M2).
4. Outcomes:
   - success: close the modal, reset the form, toast that names the month the expense was saved to; if it
     belongs to a different month than the one on screen, say so and offer a way to jump to that month
     (EC-M6). Wait for the invalidation promise before showing the final state so the user sees fresh
     numbers.
   - 422: keep the modal open and the input intact, map backend field errors onto the right fields (and
     a general message if a field is unknown); do not clear anything (EC-M5, AC-10).
   - 401/403: single shared refresh already handled by httpClient; if it ends in a redirect, nothing more to
     do; for 403 show a permission message.
   - "unconfirmed" (network/timeout/502/503/504): show the dedicated "we couldn't confirm the result — check
     the list before trying again" message, keep the form open, do NOT auto retry (EC-M4, AC-11).
   - other server error: generic translated message; never show raw upstream text beyond the API's own
     `message`/`errors` strings (SEC-12).
5. No console logging of payloads or error bodies. No localStorage. No dangerouslySetInnerHTML.
6. Remove any leftover add/edit/delete handlers from the screen hook/props that this prompt makes obsolete.

Tests (React Testing Library + MSW): clicking Save 5 times quickly => exactly 1 POST (AC-07); Enter held
down => 1 POST; modal not closable while pending; 422 keeps values and shows field errors with 0 refetches
(AC-10); success => POST + one list + one summary GET and the toast text mentions the month (AC-08/09);
network failure => message shown, no retry, one list refetch (AC-11); future-month expense => message
about the other month (EC-M6); Arabic locale render sanity.

Acceptance: AC-07..11, AC-19, AC-20, AC-23 (form part), SEC-4/5/11/12 respected.

Report: field list, error-mapping table (backend field -> form field), message keys added, tests added,
and the exact behaviour you chose for jumping to another month.
```

---

## Prompt 7 — Dashboard consumes the shared cache

```
Goal: let the Dashboard show the current month's expense total using the SAME cache entry as the
Expenses page, with zero extra requests when it is already cached, and nothing for receptionists.

Read: 01-SYSTEM-DESIGN.md F7, ADR-02, ADR-03, ADR-13, OQ-3, OQ-4, AC-03, AC-12, AC-13, EC-A3;
src/features/dashboard/** (the overview screen is currently mock data; look at StatsCards,
RevenueExpenseChart, mockDashboardData and the overview index first).

Rules specific to this step:
- Touch the dashboard as little as possible. Do NOT connect other dashboard widgets to the API, do NOT
  build a multi-month trend chart (the contract has no multi-month endpoint — report it as OQ-4), and do
  NOT change /dashboard/stats usage.
- Consume ONLY the exported summary hook/queryOptions from the expenses feature; never re-declare the
  key or options in the dashboard, never read the list cache, never sum anything.

Tasks:
1. Find where the dashboard displays an expense number/mock. Propose (in your plan) the smallest change
   that replaces just that value with the current-month total from the shared summary query. If the
   existing structure makes this impossible without broader changes, STOP and ask me before proceeding.
2. Owner only: the expense widget is not rendered for receptionists, and its query is disabled for them,
   so no request is ever sent (EC-A3, AC-13).
3. States: loading, error with a local retry, and empty (zero) that do not break the rest of the dashboard
   (EC-U4). Money via the 2-decimal helper.
4. Month used = current Cairo month from the Prompt 2 utility, so the key is identical to the Expenses
   page default.

Tests: with the summary already cached (render Expenses first, then Dashboard) => 0 summary requests;
Dashboard first then Expenses => 1 summary request total and Expenses fetches only its list; after a
create elsewhere while the dashboard is not mounted => mounting it triggers exactly 1 summary request and
shows the new total; receptionist => 0 requests (AC-03, AC-12, AC-13).

Report: what exactly changed in the dashboard, what remains mock, and what you recommend for the trend
chart (do not implement it).
```

---

## Prompt 8 — Verification, test completion, and QA script

```
Goal: prove every acceptance criterion. No new features.

Tasks:
1. Build a traceability table (in the implementation log) mapping every AC-01..AC-25 to either an
   automated test (name + file) or a documented manual step. Any AC without evidence = failing.
   Fill gaps with tests. Prefer real QueryClient + MSW request counting for cache/dedupe criteria.
2. Run lint, the full test suite and a production build. Paste the results. Confirm that the Devtools
   code is absent from the production bundle and that no expense data is written to localStorage,
   sessionStorage, IndexedDB or cookies (check in a browser session and state how).
3. Write a short manual QA script (steps + expected request counts) the human tester can run in a
   browser with the Network tab open, covering: first load, leave/return, new month, new category,
   paging, create with rapid clicks, create with 422, create while offline (unconfirmed state), create
   for a different month, dashboard before/after expenses, receptionist account, logout/login as another
   user, Arabic RTL + dark mode, month rollover edge (set the system clock).
4. List any acceptance criterion you could not verify and why. Do not mark the sign-off checklist
   items you did not actually verify.

Report: the traceability table, command results, and the final sign-off checklist state.
```

---

## Prompt 9 — Independent security and quality review (fresh session recommended)

```
Act as an independent senior security reviewer and staff frontend engineer. You did not write this
code. Review ONLY the changes of this task (use the git diff against the baseline) against
01-SYSTEM-DESIGN.md sections 5–7 and 02-DECISIONS-AND-IMPLEMENTATION-LOG.md Part A.

Produce a findings report, ordered by severity, with file/line, why it matters, and a concrete fix
recommendation. Do not edit code unless I ask. Check at least:
- SEC-1..13 one by one: pass / fail / not applicable, with evidence.
- Owner-only enforcement at all four layers; any path where a receptionist could cause a request.
- Any param/verb that still reaches Laravel unvalidated (including via the catch-all route).
- Any place money is summed/parsed with floating point, formatted with fewer than 2 decimals, or built
  from a UTC date.
- Any cache option that contradicts ADR-04 (especially refetchOnMount:false), any invalidation broader
  or narrower than ADR-05/13, any key built from un-normalised input.
- Double-submit: can any code path call the POST without the in-flight lock?
- Browser storage, console logging of payloads/tokens, dangerouslySetInnerHTML, raw upstream error text.
- Dead code, leftover mock data, unused i18n keys, missing ar.json keys, RTL/dark-mode regressions.
- Test quality: do the tests fail if the behaviour regresses (e.g. would the request-count tests catch
  a refetchOnMount:false regression)? Name any assertion that is too weak.
- Anything that contradicts the frozen API contract.

End with: ship / ship-with-fixes / do-not-ship, and the three most important fixes.
```

---

## Appendix — one-line reminders you can paste at any time

- *"Stop. Re-read ADR-0x and tell me whether your change contradicts it."*
- *"List every network request this screen makes on first load, on return, and after a create. Compare with AC-01, 02, 08."*
- *"Show me where the in-flight lock is acquired and released, and prove a second synchronous call cannot reach fetch."*
- *"Which files did you touch that are outside src/features/expenses and the new BFF routes? Justify each."*