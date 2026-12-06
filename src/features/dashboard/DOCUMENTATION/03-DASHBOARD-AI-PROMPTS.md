# Owner Dashboard — AI Prompt Pack

- Prompts for an AI coding agent (Cursor, Kilo, Claude Code, Copilot Agent…). Prompts only — no implementation code.
- Files in this pack: 01-DASHBOARD-CASE-STUDY-AND-DESIGN.md, 02-DASHBOARD-DECISIONS-AND-LOG.md, this file. Put them in docs/dashboard/.

---

### How to use

1. Gate 0 — owner decisions. Read the resolved D1–D9 record in section 11 of file 01 and the matching resolution table in file 02. Treat those decisions as binding; do not ask the owner to decide them again.
2. Paste Prompt D0 first (or save it as project rules).
3. Run D1 → D8 in order, one at a time. Review the diff and the log entry after each. The app must keep running after every prompt.
4. After each prompt the agent appends to Part C of file 02.

### Order of work with the Expenses pack (expenses-integration/)

- The dashboard reuses three things from the Expenses pack. Run these first (they are small):
  1. Expenses Prompt 1 — test tooling (Vitest, RTL, MSW) and a baseline.
  2. Expenses Prompt 2 — Cairo-date and exact-money utilities (they now live in src/shared/utils/).
  3. The AuthProvider "clear the QueryClient on login and logout" change (Expenses Prompt 4, item 7).
- The rest of the Expenses pack is independent; the dashboard does not need the Expenses screen to be finished. Expenses Prompt 7 is superseded by this pack.

---

### Prompt D0 — Shared context and ground rules (paste first)

- You are a senior frontend engineer at a large international software company working on the "Gym Management System" frontend: Next.js 16 App Router, React 19, TanStack Query v5, Mantine, React Hook Form + yup, i18next (Arabic/RTL), Tailwind 4. The browser talks only to Next.js route handlers under src/app/api (a BFF) which forward to a Laravel API. Tokens are HttpOnly cookies.
- Your task, across several prompts, is to build the real Owner Dashboard (Feature 4) on top of the frozen API contract. It must help the user DECIDE what to do next, open very fast, ship a small bundle, and make the fewest backend requests possible by using the TanStack Query cache as its data store.

### D0 — READ FIRST, before touching anything

- docs/dashboard/01-DASHBOARD-CASE-STUDY-AND-DESIGN.md (case study, contract inventory, decision model, system design, edge cases ED-x, security SD-x, acceptance criteria ACD-xx, open decisions)
- docs/dashboard/02-DASHBOARD-DECISIONS-AND-LOG.md (ADR-D01..D15 are binding; owner decisions D1–D9; the removal register; you append to Part C as you work)
- docs/expenses/ (the Expenses pack) for shared conventions: ADR-04/05/06/11/12 and the shared Cairo-date and money utilities.
- The code you will build on: src/shared/api/*, src/features/dashboard/**, src/features/{reports, reminders,communication,attendance,members,plans,store,expenses}/api/*, src/features/auth/**, src/shared/components/Providers.tsx, src/app/api/** and src/server/**.

### D0 — NON-NEGOTIABLE RULES

1. The API contract (API_Documentation.pdf) is frozen. Never invent fields, endpoints, params or behaviour. If the UI wants something the contract cannot give, remove or adapt the UI.
2. The code is the source of truth. README.md and DEVELOPER_GUIDE.md still describe RTK Query and src/Service/...; ignore those parts. Do not introduce Redux/RTK.
3. Follow ADR-D01..D15 and the resolved owner decisions D1–D9. If you believe one is wrong, STOP and ask, or log an "ADR-Dxx (deviation)" with reasoning. Never deviate silently.
4. Architecture: api/ -> domain/ (pure) -> hooks/ -> components/ -> screens/. domain/ imports nothing from React or TanStack Query. Components never call the API. The dashboard may import other features' api/ query-option factories (never their UI); no feature imports the dashboard.
5. Clean code at senior level: single responsibility, no duplicated code (one StatCard, one WidgetCard, one WidgetState, one prefetch helper...), small pure functions, descriptive names, no magic numbers (thresholds in one config file), no dead code, no commented-out code, no TODO placeholders, typed contracts (no `any` in new code), comments only where the "why" is not obvious.
6. Requests are a budget: Owner cold load = 3, Receptionist = 1, return while the relevant cache entry is retained and not invalidated = 0, and segment lists are fetched only on user intent. There is no time-based Dashboard refetch. A financial mutation may explicitly refetch only already-cached overlapping financial-summary entries; do not create uncached history queries. Never add another request path without updating the budget in the log and asking me.
7. Do not change unrelated features. Touch shared files only with small, additive, backward-compatible edits and say exactly what and why. Do not upgrade, remove or replace dependencies; add only what a prompt names. Do not run git commit/push/branch. No secrets in code.
8. Security first: owner-only data, nothing sensitive in storage/logs/keys, render all backend text as text, allow-list URLs, treat client checks as UX only.
9. Conventions: folder layout like src/features/plans, i18n keys in BOTH en.json and ar.json, dark + light mode, RTL, existing toast API, absolute "@/..." imports, 4-space indentation.
10. Be honest: only say a command, test or measurement ran if it ran, and paste the key result. If anything is ambiguous or blocked, stop and ask one precise question instead of guessing.

### D0 — OUTPUT FORMAT FOR EVERY PROMPT

- Before coding: a short plan (files to create/modify/delete, risks, request-budget impact).
- After coding: append an entry to Part C of the log, then summarise in <= 15 lines: what changed, which ACD-xx are covered and how they were verified, what you did NOT do, questions for me.
- Reply "understood" and list the 5 rules you consider most important. Do not write code yet.

---

### Prompt D1 — Initialisation and removal of what is not needed (do this before any feature work)

- Goal: make the repo ready for the dashboard and remove everything the contract cannot support, while keeping the app running. No new features in this step.
- Read: file 01 sections 2 and 3; file 02 Part B (removal register) and ADR-D10, ADR-D13.

### D1 — Tasks

1. Prerequisites. Read Part B of the Expenses implementation log. Verify these exist: test tooling (Vitest, React Testing Library, MSW, a working "npm test"), shared Cairo-date and exact-money utilities under src/shared/utils, and the AuthProvider clear-on-login change. If any is missing, STOP and tell me which Expenses prompt to run first. Do not re-implement them here.
2. Baseline (record in the log, do not "fix" unrelated problems): clean install, lint, production build. From the build output record the size of the /dashboard/overview route (route-specific JS and first-load JS). List the dashboard feature files with line counts. Identify which npm packages end up in the overview route (use the build output; use a bundle analyzer only if I approve adding it as a devDependency). If you can run Lighthouse (mobile, throttled) on the overview page, record Performance, LCP, CLS, INP; otherwise say so.
3. Removal. Work through the removal register R1-R10 in file 02 Part B. For EACH item: grep the whole repo for usages first; delete only if nothing outside the dashboard uses it; otherwise keep it and report why. Remove the related i18n keys in BOTH en.json and ar.json only if they are unused anywhere in the app. Do NOT remove chart.js or react-chartjs-2 (verify and report who uses them). Do NOT touch: DashboardFeatureRoutes, dashboard/pages/PlansPage and StorePage, screens/plans and screens/store, either route tree (src/app/(dashboard) and src/app/dashboard) — preserve both route structures and report their distinct responsibilities; do not call them duplicates.
4. Keep the screen rendering. Trim the mock data to the contract-shaped subset that is still displayed (active members, attendance snapshot, the four segment counts, 7-day trend, selected-period revenue/expenses/net profit) so the page works until D4/D5 replace it. Remove the demo toggle and fake loader. Keep the Today / This Week / This Month period-switcher UI; replace its mock-only behavior with the approved financial-range behavior in D5. R11 (whole-page skeleton) and R12 (chart.js widgets) are NOT removed in this step.
5. Do not create empty folders or placeholder files. The new structure is created in the prompts that add real files.
6. Re-run lint and build; compare with the baseline.

### D1 — Acceptance

- ACD-24 (items R1-R10 closed or justified); the page still renders; lint/build results are no worse than the baseline; no behaviour change outside the dashboard.

### D1 — Report

- Baseline numbers; the register with each item's outcome and the grep evidence summary; keys removed; bundle size delta; anything you kept and why; confirmation of what you did not touch.

---

### Prompt D2 — Domain layer: types, shared helpers, the priority engine (pure, fully tested)

- Goal: build the pure, framework-free core of the dashboard. No UI, no network, no React in this step.
- Read: file 01 sections 3, 4 (decision model), 7 (ED-1..8), ADR-D01, ADR-D11, ADR-D12; the shared Cairo-date and money utilities.

### D2 — Create under src/features/dashboard/

- A. types — contract-shaped types only: stats response (active_members, today_attendance, segmentation with the four keys, attendance_trend entries), financial summary (decimal strings), reminders list item (id, title, due_date, reminder_note, status), role union. Plus the domain types: Priority (id, severity, titleKey, params, cta, source), CTA kind, view-models.
- B. domain/attendance — build the 7-day Cairo window ending today from the API entries (map by date, missing = 0, ignore extras, ascending); mark today as "in progress"; compute the average and "yesterday vs average" using COMPLETED days only; return "insufficient data" when fewer than the configured minimum days exist (ED-2, ED-3).
- C. domain/financial — turn the financial summary strings into a month view-model using the shared exact-money helpers: revenue split, expenses, net profit sign, malformed values become a typed "invalid" result, never NaN (ED-7). No floating point for displayed money.
- D. domain/priorities — one small pure function per rule from the registry in file 01 section 4.2 (expiring, reminders-due, expired, net-loss, inactive, new-no-visit, quieter), each declaring severity, order, roles it applies to, and which data it needs. A pure rankPriorities function applies: role filtering, skipping rules whose data is missing, ordering by severity then rule order then magnitude, and the MAX cap. Distinguish the "all clear" and "brand-new gym" outcomes (file 01 section 4.3) as explicit result types, not as an empty array. Reminders: count overdue vs due today using the Cairo date; expose the first title for the message parameters.
- E. config — ONE file for thresholds and order: MAX_PRIORITIES, PROFIT_WATCH_MIN_DAY, ATTENDANCE_DROP_RATIO, MIN_TREND_DAYS, rule order. Defaults come from file 01; add a short comment with the owner-approved values: PROFIT_WATCH_MIN_DAY=10, ATTENDANCE_DROP_RATIO=0.70, MAX_PRIORITIES=5, and the existing rule order from file 01 §4.2. Keep the values in this one config file; they are approved product decisions, not open placeholders.
- F. A URL helper for the CTA targets (segment deep links to the communication page, reminders and expenses pages) so no component builds paths by hand, and a WhatsApp URL validator (protocol https and host wa.me only) that returns the safe URL or null (SD-4).
- G. Financial period helpers (pure): support Today / This Week / This Month using Cairo date bounds; reuse the existing shared date utilities and Reports convention for the week-start day (do not invent a different week boundary). Normalize each range into exact `from`/`to` strings for the Reports query key. The period switch applies only to financial KPIs.

### D2 — Rules

- Files small and single-purpose; no imports from React, TanStack Query, i18next or Mantine inside domain/; titles are i18n keys with params, never concatenated strings.

### D2 — Tests (Vitest, table-driven)

- Every rule on/off and at its boundary.
- Ordering and ties; cap.
- Role filtering (receptionist gets no money/reminder priorities).
- Missing/failed data skips only the affected rules.
- All-clear vs brand-new vs priorities-present.
- 7-day window with missing days, extra days, unordered input, fewer than minimum days.
- Quarter-day clock cases around Cairo midnight (inject "now").
- Negative net profit before and after PROFIT_WATCH_MIN_DAY.
- Malformed money strings.
- WhatsApp validator with javascript:, http:, other hosts, lookalike hosts (wa.me.evil.com), empty, null.

### D2 — Acceptance

- ACD-10, ACD-11, ACD-12, ACD-13 (validator), part of ACD-23 (domain purity). Lint and tests pass; no UI changed.

### D2 — Report

- Files, the final rule table as implemented (order, severity, thresholds), any rule you believe is wrong or missing and why, tests added.

---

### Prompt D3 — BFF support for the endpoints the dashboard needs

- Goal: make sure every endpoint the dashboard calls goes through a hardened BFF route, with minimal additions and without duplicating work owned by other features.
- Read: file 01 section 3 (inventory), section 8 (SD-1, SD-2, SD-8); ADR-D02; the existing BFF pattern in src/app/api/plans/**, src/server/**, and — if the Expenses pack was run — its BFF routes and the additive "search override" option of proxyBackendRequest.

### D3 — Tasks

1. Inventory first. For each of: GET /dashboard/stats, GET /reports/financial-summary, GET /reminders (status=due|upcoming), GET /members/segmented — report whether a dedicated BFF route exists or the generic catch-all route is used. Do not change anything that already exists and is hardened.
2. For each MISSING route add a dedicated handler following the plans pattern:
   - stats: allowed for owner and receptionist; accepts NO query parameters (drop everything);
   - financial-summary: owner only (early 403 without calling the backend); from and to required, real YYYY-MM-DD dates, from <= to; forward only those;
   - reminders: owner only; only status in {due, upcoming} or none; forward only that;
   - segmented: owner and receptionist; no parameters.
   - Methods other than GET -> 405. Same 422 body shape as the existing validation helper. Pass through upstream 401/403/422/5xx untouched so the existing refresh flow keeps working. Cache-Control: no-store on responses. Never log bodies, tokens or upstream URLs.
3. Reuse the existing proxy option for supplying the exact query string; if it does not exist yet, add it as one small additive, backward-compatible option and prove existing callers are unchanged.
4. If another pack already owns one of these routes (for example the reminders or communication features), do not duplicate it: report it and reuse.

### D3 — Tests

- Call the exported handlers with real Request objects and a mocked fetch/session.
- Receptionist -> 403 for financial and reminders with fetch NOT called.
- Stats ignores a ?day=... param.
- Invalid dates and from > to -> 422 without calling the backend.
- Unknown status -> 422.
- Wrong method -> 405.
- Cache-Control present.
- Existing routes unchanged.

### D3 — Acceptance

- ACD-02 (server half), SD-1, SD-2, SD-8. Lint and tests pass.

### D3 — Report

- The inventory table, routes added, the exact allow-lists, tests added.

---

### Prompt D4 — Data layer: query options, freshness tiers, invalidation registry, prefetch, cache-only readers

- Goal: implement the data layer so the dashboard makes the minimum possible requests, shares cache entries with other features, and is refreshed only by the events that really change it. No visual changes in this step.
- Read: file 01 sections 5.2-5.5 and 7 (ED-9..14), ADR-D02..D06, ADR-D09, ADR-D11; the Expenses ADR-04 and ADR-05; src/shared/api/*; the *Queries.ts files of reports, reminders, communication, attendance, members, plans, subscriptions, store and expenses; AuthProvider and Providers.

### D4 — Tasks

1. src/features/dashboard/api/dashboardQueries.ts (queryOptions factories only, no React):
   - stats: key includes the Cairo date as a KEY-ONLY discriminator; the request itself has NO query string; `staleTime: Infinity`; retain `gcTime: 30 minutes`.
   - Use, do not re-declare, the Reports financial-summary factory/key for the default full-month summary (used by the net-loss rule, D1 comparison, and monthly history). Also support the selected Today / This Week / This Month range through normalized Cairo `from/to` params; This Month is the default and shares the same full-month key. Financial entries use `staleTime: Infinity`, `gcTime: 2 hours`.
   - Due reminders use a key with status and Cairo date, `staleTime: Infinity`, `gcTime: 30 minutes`. Use the communication-owned segmented factory for intent prefetch.
   - Do not configure polling, `refetchInterval`, WebSockets, `refetchOnWindowFocus`, or `refetchOnReconnect`. Keep default `refetchOnMount` behavior so explicitly invalidated cached entries can refresh when the user returns; never set `refetchOnMount:false`.
2. src/shared/api/invalidation.ts — implement the event policy from file 01 §5.4. This is local mutation-success handling, NOT WebSocket/server-pushed real-time updates:
   - `attendanceChanged` must NOT refetch or invalidate Dashboard Stats; do not issue a Dashboard Stats request per attendance check-in. Attendance is a daily aggregate snapshot, not a live counter or event stream. The Dashboard reads the aggregate only as part of its normal Stats snapshot request (for example, on cold load, an explicit user Refresh, or the next visit after the daily attendance window has closed); it must not schedule an end-of-day timer, polling, or background request. Invalidate communication segmented only if required by segment membership.
   - Do not make one Dashboard request for each attendance record. Even if 500 members check in, those 500 attendance mutations must cause zero Dashboard Stats requests. The aggregate count is obtained in one Stats response, not by 500 follow-up requests. If the frozen API contract does not guarantee the required daily aggregate/finalized-day semantics, STOP and report the exact contract limitation; do not invent an endpoint, field, scheduler, or client-side aggregation from unpaginated attendance records.
   - `memberChanged`, `subscriptionChanged`, and `planChanged` mark Dashboard Stats invalid using `refetchType: 'none'`; no immediate Stats request.
   - `reminderChanged` marks reminders invalid with `refetchType: 'none'`.
   - Financial events (`expenseChanged`, `saleChanged`, `subscriptionChanged`) first find only already-cached `reports` financial-summary query entries whose `from/to` ranges overlap the affected transaction date/range, then explicitly refetch those exact entries (active and inactive). This updates a cached previous-month entry even when its widget is not mounted. Never create/fetch an uncached historical month just for a cache-only widget.
   - `templateChanged` affects communication only.
   - Keep the registry declarative with narrow matchers; avoid broad query-root invalidation.
3. Migrate the existing scattered invalidations (attendance, plans, members, subscriptions, store, expenses, reminders, communication) to the registry. Store sale and expense create must never refetch Dashboard Stats. For financial mutations, use the existing mutation date/range variables or response; do not invent API fields. For events whose source feature is still mock, record pending wiring. Show me a before/after table of every invalidation touched.
4. Hooks (src/features/dashboard/hooks), one per widget, each returning a minimal view-model through `select` and the Part D2 domain functions: stats (with the normalised 7-day window), full-month financial summary for priorities/history, selected-period financial KPIs, due reminders, priorities (composes required sources; skips sources that are disabled or failed), and explicit Refresh (user action only; refetches the visible selected dashboard sources, not cache-only historical readers).
   - Role gating: money and reminder queries are enabled only for owner AND auth ready (use the permissions map pattern; add the needed entries). A receptionist never fires them (ED-15).
   - A 403 on the money query hides money widgets without retries (ED-16).
5. Cache-only readers (ADR-D03, ED-14): hooks that read the previous-month financial entry (delta), the last 6 calendar-month financial entries (text summary), the segmented entry (3-member preview), and the expenses month entry (top category) with fetching DISABLED. They return data or "not loaded" — never zero for missing — and update reactively when other screens fill the cache. These readers do not initiate requests on render, scroll, or period changes. A successful financial mutation may explicitly refetch an overlapping financial-summary query only when that exact query was already in the Query Cache (active or inactive); that request is owned by the central mutation registry, not by the cache-only reader. Document which hooks may fetch and which never do.
6. Intent prefetch (ED-9): a hook that prefetches the segmented members on hover, focus and touchstart of a segment CTA, once per freshness window (rely on key de-duplication), with no effect without intent.
7. Landing prefetch (ADR-D09): export prefetchDashboard(queryClient, role) (1 request for receptionist, 3 for owner, same keys as the hooks). Add an optional onAuthenticated(user) callback prop to AuthProvider, called on login and on session restore, and wire it in Providers. auth must not import dashboard.
8. Session safety: confirm the QueryClient is cleared on login and logout (Expenses pack); if not, add it here. Nothing in storage.

### D4 — Tests

- Real QueryClient + MSW hit counters; unmount/remount to simulate navigation; prove library behaviours instead of assuming them.
- Owner cold mount = exactly 3 requests in the same tick, none other (ACD-01); receptionist = 1 (ACD-02).
- Remount while cached and not invalidated = 0 (ACD-03); verify there is no time-based stats TTL refetch by advancing fake timers.
- Intent: hover/focus/touch = at most 1 segmented request per window; none without intent (ACD-04); the communication consumer then makes 0 requests (ACD-05).
- Landing prefetch: calling it before mount, then mounting = still the same 3 requests (ACD-06).
- Registry matrix: attendance check-ins never cause Dashboard Stats requests; stats/reminder snapshots are marked invalid without immediate refetch; financial mutations refresh only cached overlapping financial-summary entries; store sale and expense create never refetch stats (ACD-07).
- Cache-only readers initiate 0 requests when rendered, scrolled into view, or switched between periods; show "not loaded" for gaps and update when another consumer fills the cache. Separately verify that a successful financial mutation refetches only already-cached overlapping financial-summary entries, including inactive entries, through the central registry (ACD-07/08).
- Day rollover with fake timers: the next Dashboard query uses a new key and fetches once only when that key is not cached; no background midnight timer/request (ACD-09).
- Simulate 500 successful attendance mutations: no Dashboard Stats requests are caused by those mutations. The Dashboard obtains the daily aggregate in one normal Stats snapshot request only; no per-check-in request, polling, scheduled end-of-day request, or background timer is allowed. One explicit Refresh issues at most one Stats request. Verify and document whether the frozen API contract guarantees the daily aggregate/finalized-day semantics; if not, mark that requirement blocked and ask for a backend contract decision rather than inventing behavior.
- Period switch: Today / This Week / This Month changes only financial KPIs; cached range = 0 request, uncached selected range = 1 financial-summary request.
- Backdated financial mutation: only previously cached overlapping date ranges refetch, including inactive entries; uncached months stay untouched; previous-month cache comparison reflects the refreshed response.
- Stats request URL has no query string (ED-10).
- 403 on money query: widgets hide, no retry loop (ED-16).

### D4 — Acceptance

- ACD-01..09. Lint and tests pass.

### D4 — Report

- Final keys and cache-options table; the invalidation before/after table; the request budget measured; period-range normalization and week-start convention; hooks and their enabled rules; events pending wiring; tests mapped to ACD ids.

---

### Prompt D5 — UI: composition, widgets, attendance SVG, resilience and states (replace the mock, delete the rest)

- Goal: build the dashboard screen from the Part D4 hooks. Small, fast, accessible, decision-first. Replace the remaining mock usage and delete what is no longer needed.
- Read: file 01 sections 4, 5.6, 6, 7 (ED-4,5,17,18,20), 8 (SD-3..5), 9 (ACD-11..13, 15..27); ADR-D07, D08, D10, D11, D15; the existing dashboard components (for visual language only).

### D5 — Tasks

1. Shared UI primitives in components/ui, reused by EVERY widget — no duplicated card markup or inline-style blocks:
   - WidgetCard (frame)
   - StatCard (label, value, optional delta, hint)
   - PeriodSwitcher (Today / This Week / This Month, financial KPIs only)
   - WidgetState (loading skeleton with a fixed height / query error with Retry / empty)
   - MiniBars (the seven-day attendance visualization only; pure SVG geometry helper, role="img" with a text alternative and an sr-only data summary, colors from CSS variables, RTL-aware). Do not create a chart for the six-month financial history.
   - Move repeated colors/shadows into a single tokens module.
2. Widgets (container = hook + presentational part), each independent so one failing widget never blanks the page:
   - PriorityList (the hero): ranked items with severity indicator that is not color-only, a one-click primary action, text from i18n keys with params; the "all clear" and "brand-new gym" states from the domain result; a note when some checks are unavailable. Segment items use intent-prefetch on their CTA; if the segmented data is already cached, the item can expand to 3 members with a WhatsApp button that appears only for allow-listed URLs (SD-4).
   - KpiRow: active members, checked in today, and (owner only) Revenue / Expenses / Net Profit for the currently selected financial period (Today / This Week / This Month). The default This Month query is the full Cairo-month Reports summary used by the net-loss priority rule. Deltas appear only for This Month and only when the previous calendar month is cached; never fake. Money via the shared 2-decimal formatter. An "updated at HH:mm" indicator and a manual Refresh button.
   - ActionCenter: the four segment counters (count + deep link), intent-prefetch, no fetch of lists.
   - AttendanceMini: 7 bars from the normalised window, today's bar visually "in progress", average of completed days as a reference line, text summary. Lazy + visible-only. It uses one aggregated stats snapshot; do not refresh it after each check-in. Attendance is not real-time or near-real-time: the count is read as one aggregate from the normal Stats snapshot, not streamed or polled. Do not add a client-side end-of-day timer; if a finalized end-of-day aggregate is not guaranteed by the frozen API, report the limitation instead of fabricating a final count.
   - MonthlyFinancialSummary (decision D2): last 6 calendar months from cache-only readers, shown as a readable month-by-month text/list/table summary of Revenue and Expenses (NOT a chart); gaps or "not loaded" for uncached months; hidden entirely when fewer than 2 months are cached; never zeros. Lazy + visible-only.
   - Header: greeting with the real user name (no default), no demo toggle.
3. Screen (screens/overview/index.tsx) is composition only: layout and ordering. Keep the approved PeriodSwitcher and wire it to the financial KPI range only.
   - Above-the-fold widgets (header, priorities, KPI row, action center) are STATIC imports.
   - Below-the-fold widgets are lazy and render when near the viewport; wrap EACH lazy widget in its own Suspense boundary with a fixed-height, matching skeleton.
   - For lazy widgets, place the widget Error Boundary OUTSIDE its Suspense boundary (`ErrorBoundary -> Suspense -> LazyWidget`) so it catches a rejected lazy import.
   - Add a reusable widget-level React Error Boundary around every independent widget and an App Router `error.tsx` boundary at the existing Dashboard-specific route segment (not the shared `(dashboard)` route group). Implement `error.tsx` as a Client Component (`'use client'`) and use the supplied `reset` callback for recovery.
   - Error fallbacks must be accessible and localized. A widget render error must not blank siblings.
   - For a rejected `React.lazy` import, Retry must recreate/remount the lazy component so the importer can be attempted again; it must not require reloading the whole page.
   - Keep TanStack Query loading/error/retry states in WidgetState; Error Boundaries do not replace them. No whole-page skeleton or page-wide Suspense gate.
4. Role differences: a receptionist's DOM contains no money, reminder or trend widgets at all.
5. i18n: new keys in BOTH en.json and ar.json (priority titles with params, states, labels); Arabic numerals/RTL correct; long reminder titles truncated with a tooltip; all backend text rendered as text only.
6. Accessibility: landmarks and heading order, keyboard order, visible focus, AA contrast in light and dark, meaning not by color alone, counts not announced on every refresh (live regions only for errors/retry).
7. Delete everything now unused: mockDashboardData.ts, DashboardSkeleton (whole page), the chart.js dashboard components (AttendanceChart, RevenueExpenseChart), old SegmentCounters/StatsCards/header code that was replaced, unused i18n keys (grep first). Do NOT remove chart.js or react-chartjs-2 from package.json (other features use them). Close R9, R11, R12 in the register.

### D5 — Tests (React Testing Library + MSW)

- Owner sees all widgets, receptionist sees none of the money/reminder/trend ones (assert absence in the DOM).
- Each widget's loading/error+Retry/empty states.
- Stats 500 -> money widgets still render; financial 403 -> money widgets hide.
- All-clear and brand-new states.
- Priority CTA links.
- WhatsApp button hidden for non-allow-listed URLs.
- Period switcher changes only the financial KPI range.
- Monthly text summary hidden with < 2 cached months and shows explicit gaps otherwise.
- Each widget Error Boundary catches a render error without hiding siblings.
- Lazy import rejection reaches the widget fallback and Retry remounts the lazy component without a full-page reload.
- Each Suspense fallback has the expected fixed height.
- Route-level error.tsx renders its recovery UI.
- Arabic locale render sanity.
- No network request issued by cache-only widgets.

### D5 — Acceptance

- ACD-11..13, 15, 16, 19..27 (UI parts). Lint and tests pass; the page works in light/dark and LTR/RTL.

### D5 — Report

- Files created/modified/deleted, register items closed, a short component tree, accessibility and RTL notes, anything you were unsure the product wants.

---

### Prompt D6 — Performance pass against the baseline (measure, then fix; no new features)

- Goal: prove and, where needed, reach the budgets in file 01 section 6, without adding features.
- Read: file 01 sections 5.6 and 6; ACD-14..18 and ACD-25..27; ADR-D15; the baseline recorded in Prompt D1.

### D6 — Tasks

1. Measure after: production build route sizes for /dashboard/overview (route-specific JS and first-load JS) vs the baseline; confirm chart.js, react-chartjs-2 and any mock module are NOT in the route; list the packages that are. Run Lighthouse (mobile, throttled) if possible and record Performance, LCP, CLS, INP/TBT; if you cannot run it, say so and give a manual procedure.
2. Render profile: with React Profiler (or equivalent) show that a financial refetch does not re-render the priorities, action center or attendance widgets (ACD-17), and list the re-render count per widget on a stats refresh.
3. Fix only what the measurements justify, in this order: remove unnecessary imports (icons imported per icon, Mantine components actually used, i18n loaded once), keep above-the-fold static, keep below-the-fold lazy and visible-only, verify skeleton heights equal loaded heights (CLS), avoid layout shifts from late data, memoise only where the profiler shows a benefit, ensure the first priority paints right after the stats response. Verify Suspense fallbacks do not create layout shifts, widget Error Boundaries do not cause sibling unmounts, and route-level error.tsx remains a last-resort fallback rather than the normal widget error path.
4. If a target in file 01 is unrealistic given the baseline, record the real number and the reason; do not change the target silently and do not game the metric.
5. Add a short "performance notes" section to the log: how to re-measure, the numbers, the decisions.

### D6 — Acceptance

- ACD-14..18 and ACD-25..27 with recorded evidence (or documented deviations). Lint, build, tests pass.

### D6 — Report

- Baseline vs after table; what you changed because of which measurement; what you decided not to change and why.

---

### Prompt D7 — Verification, traceability, and QA script

- Goal: prove every acceptance criterion. No new features.

### D7 — Tasks

1. Build a traceability table in the log mapping ACD-01..ACD-27 to an automated test (name + file), a measurement (with the number), or a documented manual step. Any criterion without evidence fails. Fill gaps with tests.
2. Run lint, the full test suite and a production build; paste the results. Verify in a browser session that nothing from the dashboard is written to localStorage, sessionStorage, IndexedDB or cookies, and that responses carry Cache-Control: no-store.
3. Write a short manual QA script (steps + expected request counts) for a tester with the Network tab open:
   - owner cold load (3);
   - receptionist cold load (1);
   - leave and return while cached (0);
   - no refetch after advancing time alone;
   - cached period switch (0);
   - uncached period switch (1 financial-summary);
   - hover a segment card (1 segmented request, none without hover);
   - open communication after the hover (0);
   - run 500 attendance check-ins (0 Dashboard Stats requests from those mutations; daily attendance is one aggregate Stats snapshot, with no polling or scheduled end-of-day request);
   - explicit Refresh (at most 1 stats request);
   - perform a backdated financial mutation (refresh only already-cached overlapping financial-summary ranges);
   - block stats in DevTools (other widgets still render);
   - 403 on money (widgets hide);
   - logout/login as another user (no previous data);
   - Cairo midnight rollover (new key on next query, no background request);
   - Arabic RTL + dark mode;
   - slow 3G throttling;
   - force a widget render error;
   - reject a lazy widget chunk;
   - verify widget/route error fallbacks.
4. List any criterion you could not verify and why; do not tick sign-off items you did not verify.

### D7 — Report

- The traceability table, command results, the QA script, the final sign-off checklist state, and the owner-confirmed decisions D1-D9 with the resolved values actually used.

---

### Prompt D8 — Independent review (fresh session recommended)

- Act as an independent staff frontend engineer and security reviewer who did NOT write this code. Review ONLY this task's changes (diff against the baseline) against files 01 and 02.
- Produce findings ordered by severity with file/line, why it matters and a concrete fix. Do not edit code unless I ask.

### D8 — Check at least

- Request budget: any code path that adds a request on load; any list fetched without intent; any query that ignores role gating; stats request carrying a query string; hover prefetch that can fire repeatedly.
- Cache: any refetchOnMount:false; any key built from un-normalised input; any invalidation that is broader or narrower than the registry table; any wasteful dashboard invalidation left in other features; any cache-only reader that can fetch.
- Domain: purity (no React/Query/i18n runtime imports), correctness of each rule and its boundaries, use of completed days only, thresholds only in the config file, malformed data handling.
- Security: SD-1..SD-8, especially the WhatsApp allow-list, PII in cache/logs, rendering of backend text, money visible to receptionist anywhere in the DOM.
- Performance: chart libraries or mock data in the route, above-the-fold lazy imports, whole-page gating, Suspense waterfalls, skeleton/CLS mismatches, unnecessary re-renders, oversized imports.
- Resilience: widget-level Error Boundaries, lazy-import rejection handling, route-level error.tsx, whether query errors remain in explicit WidgetState, and whether one failing widget can hide siblings.
- Product decisions: Today / This Week / This Month affects only financial KPIs; attendance does not trigger per-check-in Stats requests; no polling/WebSocket/focus/reconnect refresh exists; financial cache invalidation is restricted to already-cached overlapping ranges.
- Clean code: duplicated widget markup or styles, components that fetch, giant files/functions, magic numbers, dead code, `any` in new code, inconsistent naming, missing ar.json keys.
- Tests: would they fail if the behaviour regressed (for example if refetchOnMount:false were added, or if an extra request were introduced on load)? Name any assertion that is too weak.
- Anything that contradicts the frozen API contract.

### D8 — Verdict

- End with: ship / ship-with-fixes / do-not-ship, and the three most important fixes.

---

### Appendix — one-line reminders you can paste at any time

- "List every network request the dashboard makes on cold load, on return, after hover, after a period switch, after 500 attendance check-ins, and after a backdated financial mutation. Compare with ACD-01..09."
- "Which file contains business rules? If it is a component, move it to domain/."
- "Show me every place that builds a card, a skeleton, or a color. Why is it not using the shared primitive?"
- "Which files outside src/features/dashboard did you touch? Justify each."