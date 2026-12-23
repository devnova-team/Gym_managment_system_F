# Owner Dashboard (Feature 4) — Case Study & System Design

- Goal: a dashboard that helps the owner/receptionist decide what to do next (not a wall of analytics), opens very fast, ships a small bundle, and makes the fewest backend requests possible by treating the TanStack Query cache as the dashboard's data store.
- Hard constraints: the API contract (API_Documentation.pdf) is frozen. The code is the source of truth (README/DEVELOPER_GUIDE still describe RTK Query — ignore).
- Relationship to the Expenses pack: this pack supersedes Prompt 7 / ADR-18 detail of expenses-integration/ for the KPI part (see ADR-D04). Everything else there still stands.

---

### 1. Case study

---

### 1.1 The problem (from the project doc, §1–2 and Feature 4)

- Gym owners run the business from notebooks and Excel. They cannot see who is about to leave, who stopped coming, or whether the month is profitable.
- Feature 4 is defined as "the interface that gathers everything and answers: what needs my attention now?" with three parts:
  1. Quick stats — active members, attendance snapshot, and financial KPIs for the selected period (Today / This Week / This Month).
  2. Actionable segments — a counter per classification (new / inactive / expiring / expired); each card opens the member list with a WhatsApp button.
  3. Six-month financial history — optional in the MVP; when shown, it is a readable text/list/table summary, not a chart.
- Product principle: data → action. A screen that only shows numbers has failed.

### 1.2 Users and jobs-to-be-done

- Owner — opens it 1–2×/day. Jobs to be done:
  1. Who must I contact today to protect revenue?
  2. Is the gym making money this month?
  3. Is a bill/licence due?
  4. Is the gym busier or quieter than usual?
- Receptionist — opens it all day. Jobs to be done:
  1. Who should I talk to at the desk (expiring, expired, inactive, new)?
  2. How many people are in today? (no money, no reminders)

### 1.3 What "good" looks like (success measures)

- Decision value: The first thing on screen is a ranked "Today's priorities" list; each item has a one-click action. Empty ≠ blank: "all clear" is a designed state.
- Traffic: Owner cold load = 3 requests, Receptionist = 1, return visit = 0 while cached; an uncached selected financial period costs at most 1 additional request; segment lists are fetched only on intent.
- Speed: First priority visible after one stats round-trip; no chunk waterfalls; CLS ≈ 0.
- Size: Dashboard route ships no chart library and no mock data; tiny dependency-free SVG charts.
- Maintainability: Pure domain logic (tested), dumb components, one hook per widget, one place for cache rules, zero duplicated widget shells.

---

### 2. Current-state audit (facts from the code)

---

### A1

- Finding: The overview screen is 100% mock: useDashboardData returns mockDashboardData, with a fake 350 ms loader and a demo "empty mode" toggle. dashboardQueries.ts is an unused stub.
- Consequence: Everything must be rewired; mock and toggle deleted.

### A2

- Finding: Six widgets: header, KPI cards (6), segment counters, attendance chart (weekly + hourly, capacity limit), revenue/expense chart, membership distribution, recent activity feed.
- Consequence: Several have no contract source (see §3).

### A3

- Finding: chart.js + react-chartjs-2 are used by ~800 lines across three dashboard components.
- Consequence: Heavy for a landing page; replace with SVG (ADR-D07). Keep the packages — Expenses/Reports still use them.

### A4

- Finding: All six sections are lazy()-imported behind Suspense, including the above-the-fold ones; whole page shows a skeleton while isLoading.
- Consequence: Extra chunk round-trips (waterfall) on the critical path; flicker.

### A5

- Finding: Invalidation is copy-pasted across features: queryClient.invalidateQueries({queryKey: queryKeys.dashboard}) appears in attendance, plans, members, store, expenses. Some are wasteful (store sale and expense create don't change /dashboard/stats; expense create also refetches dashboard).
- Consequence: Replace with one registry (ADR-D06).

### A6

- Finding: Segment cards link to /dashboard/communication?segment=…; the communication feature already owns useSegmentedMembersQuery (['communication','segmented-members',…]).
- Consequence: Reuse its key/factory for prefetch; never duplicate the fetcher.

### A7

- Finding: reportsQueries.ts already has financial-summary with free-form params; reminders/members/plans/staff/subscriptions/attendance are partly API-connected, communication/reports/expenses/dashboard are still mock.
- Consequence: Dashboard consumes query-option factories of other features; it must not re-declare their keys.

### A8

- Finding: The owner clarified that the two structures have different responsibilities: src/app/(dashboard)/* is the shared route group/layout organizing the application routes, while src/app/dashboard/* contains the Dashboard-specific URL route segment/pages; links use /dashboard/overview. They are not duplicates.
- Consequence: Preserve both route structures. Do not delete, merge, rename, or restructure either one as part of this feature (D6 in §11).

### A9

- Finding: Mock fields with no meaning in the contract: gymInfo.tier/timezone, totalMembers, capacityPercentage, peakHours, hourly check-ins, capacityLimit, per-card "+12.5% vs last month" strings.
- Consequence: Remove, or compute only when real data exists.

### A10

- Finding: DashboardOverviewHeader defaults the user name to a hard-coded "Captain Ahmed".
- Consequence: Remove the default.

---

### 3. Contract inventory → widget decisions

- Dashboard-relevant endpoints (all gym-scoped; money is Owner-only):

---

### GET /dashboard/stats (no params)

- Roles: Owner, Receptionist
- Gives: active_members, today_attendance, segmentation{new,inactive,expiring,expired} (counts), attendance_trend[7]{date,total}
- Cost: 1 request feeds 4 widgets

### GET /reports/financial-summary?from&to

- Roles: Owner
- Gives: subscription_revenue, store_revenue, total_revenue, total_expenses, net_profit (decimal strings)
- Cost: 1 request per date range

### GET /reminders?status=due

- Roles: Owner
- Gives: due + overdue reminders (ordered by due date)
- Cost: 1 small request

### GET /members/segmented

- Roles: Owner, Receptionist
- Gives: Full member lists per segment with message + whatsapp_url (no pagination)
- Cost: Potentially large — never on load

### GET /expenses/monthly-summary?month

- Roles: Owner
- Gives: expense totals by category
- Cost: Cache-only here (insight)

### Equipment, store low-stock, staff coverage

- Roles: —
- Gives: No contract support (no equipment API; no stock threshold; no coverage aggregate)
- Cost: Not on the dashboard

### Widget feasibility matrix

- Format: Widget (mock) — Source — Contract? — Decision
- Welcome header — Auth user (name) — ✅ — Keep, remove demo toggle, hard-coded name, tier/timezone
- KPI: Active members — stats.active_members — ✅ — Keep
- KPI: Total members — (none) — ❌ — Remove
- KPI: Present today — stats.today_attendance — ✅ — Keep as "Checked in today (so far)" with last-updated time; live, unfinalized snapshot only
- KPI: Revenue / Expenses / Net profit (selected period) — one financial-summary using normalized Cairo from/to bounds — ✅ owner — Keep — one request for the selected range; default is This Month
- "vs last month" deltas — previous calendar-month financial-summary — Cache-only; shown only for the This Month selection and only when the previous-month entry is already cached (D1); no request solely for the comparison
- Segment counters (4) — stats.segmentation — ✅ — Keep, become the "Action Center"
- Attendance chart (7 days) — stats.attendance_trend — ✅ free — Keep (SVG); drop hourly + capacity
- 6-month Revenue / Expenses summary — month-aligned financial-summary entries — Optional, cache-only, text/table presentation (not a chart); hidden if fewer than 2 month entries are cached (D2)
- Membership distribution — (no endpoint) — ❌ — Remove
- Recent activity feed — (3 different sources) — ❌ — Remove; replaced by Today's priorities
- Today's priorities (new) — derived from the data above + due reminders — ✅ — Add — the decision layer
- Due reminders strip (owner, new) — reminders?status=due — ✅ — Add inside priorities

---

### 4. Decision model — "Today's priorities"

- A pure function turns already-fetched data into a ranked list of actions. No component contains business rules.

---

### 4.1 Inputs / outputs

- Inputs: stats (counts + 7-day trend), financialMonth (full current Cairo month, owner; used by the net-loss priority rule), selectedFinancial (Today / This Week / This Month, owner; used only by the KPI panel), reminders (due list, owner), role, now (Cairo).
- Output: Priority[] = { id, severity: high|medium|low, titleKey, params, cta{ kind, target }, source }. Texts are i18n keys with params (never concatenated strings).

### 4.2 Rule registry

- Each rule = one small pure function; add a rule without touching others.

### Order 1 — expiring

- Trigger: segmentation.expiring > 0
- Severity: high
- Roles: both
- Why this rank: Cheapest revenue to protect: still a member, renewal imminent
- CTA: /dashboard/communication?segment=expiring

### Order 2 — reminders-due

- Trigger: due reminders > 0 (overdue counted separately)
- Severity: high
- Roles: owner
- Why this rank: Operational/penalty risk (rent, licences); shows first title + "+N"
- CTA: /dashboard/reminders

### Order 3 — expired

- Trigger: segmentation.expired > 0
- Severity: high
- Roles: both
- Why this rank: Revenue already lost; win-back
- CTA: …segment=expired

### Order 4 — net-loss

- Trigger: net_profit < 0 and day-of-month ≥ PROFIT_WATCH_MIN_DAY
- Severity: medium
- Roles: owner
- Why this rank: Expenses exceed revenue "so far this month"; early-month alerts are noise
- CTA: /dashboard/expenses

### Order 5 — inactive

- Trigger: segmentation.inactive > 0
- Severity: medium
- Roles: both
- Why this rank: Churn risk
- CTA: …segment=inactive

### Order 6 — new-no-visit

- Trigger: segmentation.new > 0
- Severity: medium
- Roles: both
- Why this rank: Onboarding follow-up (never attended after ≥ 7 days)
- CTA: …segment=new

### Order 7 — quieter

- Trigger: yesterday < ATTENDANCE_DROP_RATIO × average of completed days (≥ MIN_TREND_DAYS days)
- Severity: low
- Roles: both
- Why this rank: Context, not alarm. Uses completed days only (today is partial)
- CTA: none

### Ranking and thresholds

- Ranking: severity → rule order → magnitude. Show at most MAX_PRIORITIES = 5. Owner-approved thresholds live in one config file: PROFIT_WATCH_MIN_DAY = 10, ATTENDANCE_DROP_RATIO = 0.70, and MAX_PRIORITIES = 5; preserve the existing rule order listed above.
- Segment membership is mutually exclusive on the backend (priority expired → new → inactive → expiring); we only consume counts.

### 4.3 States (all designed)

- Priorities present → ranked list, each with one primary action.
- All clear (data loaded, nothing triggers) → positive state ("Nothing needs your attention right now").
- Brand-new gym (all counts 0 and no trend) → onboarding CTAs (create a plan, add a member), not "all clear".
- Partial data → rules whose source failed/disabled are skipped; a small note says some checks are unavailable.

### 4.4 One-click action

- Segment priorities deep-link to the communication list (already filtered). To make the next screen instant and keep WhatsApp one tap away:
  - On hover / focus / touchstart of a segment card or priority CTA → prefetch members/segmented (once per freshness window).
  - If the segmented data is already cached, the priority card can expand to show up to 3 members with a WhatsApp button (cache-only preview, no request).
  - whatsapp_url is rendered only if it passes an allow-list (https://wa.me/…) (SD-4).

---

### 5. System design

---

### 5.1 Layers and folders (separation of concerns)

```
src/features/dashboard/
  api/            queryOptions factories + key helpers ONLY (no React)        ← dashboardQueries.ts
  domain/         PURE logic (no React, no fetch, no i18n runtime)
    priorities/   rules/*.ts, rankPriorities.ts, config.ts, types.ts
    attendance.ts normalise 7-day window (Cairo dates), completed-day average
    financial.ts  exact-money view-models for selected range + calendar-month history
  hooks/          one hook per widget: adapts cache → view-model via `select`
                  useDashboardStats, useFinancialMonth, useDueReminders,
                  usePriorities (composes), useSegmentPreview (cache-only),
                  usePrefetchOnIntent, useDashboardRefresh
  components/
    ui/           StatCard, WidgetCard, WidgetState(loading/error/empty), MiniBars
    widgets/      container = hook + presentational (KpiRow, PriorityList, ActionCenter,
                  AttendanceMini, MonthlyFinancialSummary)
  screens/overview/index.tsx   composition only (layout, no data logic)
src/shared/api/invalidation.ts   domain-event → query keys registry (used by ALL features)
src/shared/utils/{cairoDate,money}.ts   shared with Expenses (single source)
```

- Dependency direction: screens → components → hooks → domain/api. domain imports nothing from React/Query. Dashboard may import query-option factories from other features' api/ (reports, reminders, communication); no feature imports from dashboard. Components never call apiRequest.

### 5.2 Request budget

- Owner, cold load: 3, parallel: stats, financial-summary (default This Month, full Cairo-month bounds), reminders?status=due.
- Receptionist, cold load: 1 (stats).
- Return while the relevant cache entry is retained and valid: 0.
- Period switch: 0 when the exact from/to key is cached; otherwise at most 1 financial-summary request for the selected range. The switch changes financial KPIs only.
- Hover/focus/touch on a segment CTA: ≤ 1 members/segmented request per freshness window (none without intent).
- Monthly text summary, previous-month deltas, segment preview, expenses top-category: 0 requests (cache-only).
- Attendance/member/subscription/plan events mark cached Dashboard Stats stale immediately. Active Stats refetch once, trailing 3 seconds after the last event; attendance batches emit one event. The Dashboard does not issue one request per attendance record.
- Reminder entries are marked invalid without immediate refetch; a later Dashboard mount or explicit Refresh obtains the updated reminder list.
- Financial mutations: refresh only financial-summary query entries already cached whose date ranges overlap the affected transaction range. Do not fetch uncached historical months just to populate a comparison or trend.
- There is no polling, WebSocket subscription, focus/reconnect auto-refresh, or work while the Dashboard is away/idle. Manual Refresh is an explicit user action. One timeout while the Dashboard is mounted targets the next Cairo midnight, recomputes day/month keys, and is then rescheduled; it is not an end-of-day finalization request. Stats use a 30-minute mount-time stale safety net and 1-hour `gcTime`. The frozen contract does not define `today_attendance` boundary, inclusion, rollover, or finality. Display “Checked in today (so far)” and “updated at HH:mm”; never compare this snapshot or present past trend dates as final.
- Why not a BFF "overview" aggregate endpoint: backend traffic would be identical (3 upstream calls), but per-source cache keys (shared with Reports/Reminders/Communication), per-source invalidation and partial failure would be lost (ADR-D02).

### 5.3 Freshness tiers and keys

---

### T1 — Dashboard stats snapshot

- Key: ['dashboard','stats',{day}] — day = Cairo date, a key-only discriminator, never sent to the backend.
- staleTime: 30 minutes as a mount-time safety net only; gcTime: 1 hour.
- Attendance/member/subscription/plan events mark Stats stale immediately. One active refetch trails the last event by 3 seconds; an offline-sync batch emits one event.
- One mounted timeout recomputes the day key at next Cairo midnight. A new key fetches once if uncached; no work is scheduled while unmounted.
- `today_attendance` is live and unfinalized. Show “Checked in today (so far)” plus the query's “updated at HH:mm” timestamp. Do not compare it to full-day averages or describe past trend dates as final.

### T2 — Financial summary

- Key: ['reports','financial-summary',{from,to}] (same Reports factory/key; normalized Cairo date bounds).
- staleTime: Infinity; gcTime: 2 hours.
- Financial mutation success first finds only existing reports financial-summary cache entries whose date bounds overlap the affected transaction date/range, then explicitly refetches those exact entries (active and inactive) so their cache data is updated even when a prior-month widget is not mounted. This includes cached previous-month entries used by D1 and cached monthly entries used by D2. Do not create a query for an uncached period.

### T3 — Due reminders

- Key: ['reminders','due',{day}].
- staleTime: Infinity; gcTime: 30 minutes.
- Reminder mutations mark the query invalid without an immediate request; next mount or explicit Refresh updates it. New Cairo-day key is used on the next query after midnight.

### T4 — Intent — segmented members

- Key: ['communication','segmented-members',{}] (communication-owned).
- Keep the communication feature's own cache policy. Prefetch only on user intent.

### Cache-only — previous-month deltas, six-month text summary, segment preview, top category

- Read existing keys with fetching disabled. Missing entries are displayed as unavailable/gaps, never zero.
- These readers never fetch. A successful financial mutation may explicitly refetch an overlapping query only if that exact query was already present in the Query Cache before the mutation, whether active or inactive.

### Notes on freshness

- Do not configure refetchInterval, WebSocket listeners, polling, refetchOnWindowFocus, or refetchOnReconnect for Dashboard data.
- Keep the default refetchOnMount behavior: an explicitly invalidated entry can be refreshed when the user returns to the Dashboard. Do not set refetchOnMount: false.
- The only Dashboard timer is one timeout to next Cairo midnight while mounted; it recomputes date keys and is not scheduled while away/idle.
- Manual Refresh is a deliberate user action and refreshes only the visible/selected active dashboard sources; it must not turn cache-only readers into fetching queries.
- Cache is in-memory only (no localStorage/IndexedDB) and is cleared on login/logout.

### 5.4 Invalidation registry (replaces copy-paste)

- One shared module maps successful domain mutations → the smallest affected query keys. These are local mutation callbacks, not server-pushed real-time events.
- attendanceChanged → mark Dashboard Stats stale and coalesce one active refetch after 3 seconds; invalidate communication segmented only when membership may change.
- memberChanged → mark Dashboard Stats stale and coalesce one active refetch after 3 seconds; invalidate communication segmented as appropriate.
- subscriptionChanged → mark Dashboard Stats stale and coalesce one active refetch after 3 seconds; refresh only already-cached overlapping financial-summary ranges when an existing mutation date/range is available; invalidate communication segmented as appropriate.
- planChanged → mark Dashboard Stats stale and coalesce one active refetch after 3 seconds (segment thresholds may change); invalidate communication segmented as appropriate.
- expenseChanged → refresh only already-cached overlapping reports financial-summary ranges and expense-scoped keys; never Dashboard Stats.
- saleChanged → refresh only already-cached overlapping reports financial-summary ranges; never Dashboard Stats.
- reminderChanged → mark reminder query invalid without immediate refetch.
- templateChanged → communication only.
- For financial changes, use the transaction date/range from the existing mutation variables or response; do not invent API fields. Find existing cached ['reports','financial-summary',{from,to}] entries whose date intervals overlap the affected range. Explicitly refetch those exact existing entries, including inactive entries (for example a cached November query while December is selected), so the cache is updated immediately after the successful mutation. Never create a query for an uncached historical month solely for the Dashboard trend/comparison. Avoid broad root invalidation. For Stats, use refetchType: 'none' to mark stale immediately, then only the shared trailing 3-second scheduler may refetch the active query.
- Features call the appropriate registry function in onSuccess. Existing scattered calls are migrated one by one; store/expense mutations must not refetch Dashboard Stats.

### 5.5 Landing prefetch

- At the composition root (Providers), AuthProvider receives an optional onAuthenticated(user) callback (fires on login and on session restore). It calls prefetchDashboard(queryClient, role) which starts the 1 or 3 queries immediately — before the dashboard route mounts. The dashboard then joins the in-flight requests (same keys → no duplicates). auth never imports dashboard.

### 5.6 Rendering strategy, Suspense, and error isolation

- Above the fold = static imports: header, priorities, KPI row, action center. Do not put these behind lazy chunk boundaries or a page-wide Suspense boundary.
- Below the fold = lazy + visible-only: the attendance mini-chart and six-month text summary load when near the viewport (IntersectionObserver). Each deferred widget has its own `<Suspense>` boundary with a fixed-height, widget-specific skeleton; one slow chunk must not block another widget.
- Widget-level Error Boundary: wrap each independently rendered widget. A render exception or rejected lazy import shows that widget's compact error fallback and does not blank sibling widgets. The fallback provides a safe Retry/reset action.
- Route-level safety net: use the Next.js App Router error.tsx boundary at the existing Dashboard-specific route segment for otherwise uncaught route errors. Implement it as a Client Component ('use client') and use Next.js's supplied reset callback for recovery. Do not add or replace the global error boundary unnecessarily.
- Query errors remain widget states: the normal TanStack Query loading/error/retry state is rendered through WidgetState; do not assume a React Error Boundary catches a rejected query unless throwOnError is deliberately configured.
- No whole-page skeleton or page-level isLoading gate. Fixed-height widget skeletons prevent layout shift. Stats paints priorities independently of financial/reminders.
- Each widget owns its hook and subscription → a financial refresh re-renders only financial widgets.
- The seven-day attendance visualization may use dependency-free SVG (MiniBars) with geometry in a pure helper, role="img" and a text alternative. The six-month financial trend is not a chart: it is a readable month-by-month text/list/table summary.

---

### 6. Performance and bundle budget

- (Targets to confirm against the Prompt D1 baseline.)
- Route-specific JS (gzip) for /dashboard/overview: ≤ 35 KB, excluding shared framework chunks
- Contains chart.js / react-chartjs-2 / mock data: No
- Lighthouse mobile (Slow 4G, 4× CPU): Performance ≥ 90
- LCP / CLS / INP: ≤ 2.0 s / ≤ 0.05 / ≤ 200 ms
- Time to first decision: priorities visible after 1 stats response
- Re-renders: financial refresh re-renders only money widgets
- Measure before (baseline) and after; if a target is unrealistic given the baseline, record the real number and the reason — don't pretend.

---

### 7. Edge cases (ED)

---

### Data & time

- ED-1 One mounted timeout at next Cairo midnight recomputes day/month keys; new Stats and due-reminder keys are used, with no timer while unmounted.
- ED-2 `today_attendance` is an explicitly live, unfinalized snapshot: label it “Checked in today (so far)” with “updated at HH:mm”; never compare it with a full-day average. Attendance comparisons use completed trend days only, and past trend days are not represented as final.
- ED-3 attendance_trend may omit zero days or return fewer/more than 7 entries → build the 7-day Cairo window and map by date; missing = 0; ignore extras; sort ascending.
- ED-4 Brand-new gym vs healthy gym (both have no priorities) → different states (§4.3).
- ED-5 Net profit negative early in the month → medium "so far this month" wording, only after PROFIT_WATCH_MIN_DAY.
- ED-6 financial-summary empty period returns zeros → show zeros, not an error.
- ED-7 Money strings: strict parse; malformed → that KPI shows an error state, never NaN; formatting via the shared 2-decimal helper.
- ED-8 to = last day of month (future date) is accepted by the API; keys stay stable all month.

### Cache & requests

- ED-9 Hover storms/touch: prefetch once per window (key-deduped); no repeated requests while hovering.
- ED-10 Stats key contains day but request has no query string (contract: no params).
- ED-11 Dashboard opened before any other screen → only its own queries; opened after Expenses/Reports → financial month and previous month may already be cached → 0 requests for them.
- ED-12 Mutation while dashboard unmounted → entries are invalidated and refetch on next mount (do not rely on refetchOnMount:false).
- ED-13 Two tabs / two devices: no real-time synchronization or automatic cross-device refresh; show the last-updated snapshot and provide explicit manual Refresh.
- ED-14 Cache-only widgets must show gaps/hidden, never zeros, for uncached data. A financial mutation may refresh an overlapping financial-summary key only when that key was already cached.

### Roles & failures

- ED-15 Receptionist: money and reminder queries are disabled (not fired and ignored); widgets absent from the DOM.
- ED-16 Role revoked mid-session → 403 on money query → hide money widgets quietly, no retry loop.
- ED-17 Stats fails but financial succeeds (and vice-versa) → each widget shows its own error/retry; page never blank. An unexpected render/lazy-import failure is isolated by that widget's Error Boundary.
- ED-18 Offline/slow → show cached data with an "updated at HH:mm" indicator; no polling or reconnect auto-refetch; manual Refresh is user-triggered.
- ED-19 401 during load → shared refresh flow (already in httpClient) → one replay.
- ED-20 Very large numbers / Arabic digits / RTL / long reminder titles → truncate with tooltip, never overflow.

---

### 8. Security (SD)

---

### SD-1

- Threat: Receptionist reaching money/reminders
- Mitigation: Disabled queries + not rendered + BFF owner check + Laravel JWT

### SD-2

- Threat: Unexpected params forwarded
- Mitigation: BFF allow-lists: stats no params; financial from/to validated; reminders status ∈ {due, upcoming}; segmented no params

### SD-3

- Threat: Member PII (names/phones) lingering
- Mitigation: Segmented data only in memory; wiped on logout/login; never persisted, never logged

### SD-4

- Threat: Malicious/poisoned whatsapp_url (javascript:, other hosts)
- Mitigation: Render only if protocol https: and host wa.me; otherwise hide the button; rel="noopener noreferrer", target="_blank"

### SD-5

- Threat: XSS via names / reminder title / notes
- Mitigation: Render as text only; no dangerouslySetInnerHTML

### SD-6

- Threat: Tokens in keys/logs
- Mitigation: Nothing sensitive in query keys, URLs, or console output

### SD-7

- Threat: Client-side gating mistaken for security
- Mitigation: Role checks in UI are UX only; BFF + Laravel enforce

### SD-8

- Threat: Financial data persisted/cached by browser or proxies
- Mitigation: In-memory cache only; BFF responses Cache-Control: no-store

---

### 9. Acceptance criteria (ACD)

---

### Requests & cache

- ACD-01 Owner cold load → exactly 3 GETs (stats, financial-summary, reminders?status=due) issued in the same tick; none to /members*, /attendance*, /expenses*, /subscriptions*, /store*.
- ACD-02 Receptionist cold load → exactly 1 GET (stats).
- ACD-03 Leave and return while cache entries are retained and not invalidated → 0 requests while fresh; the 30-minute Stats stale safety net is evaluated only on mount. Explicitly invalidated snapshots refresh on return or through the event scheduler.
- ACD-04 Hover/focus/touch on a segment CTA → at most 1 members/segmented per window; without intent → 0.
- ACD-05 After that prefetch, opening the communication page issues 0 segmented requests.
- ACD-06 After login/session restore, the dashboard queries are already in flight before the route mounts; mounting adds 0 duplicates.
- ACD-07 Registry matrix test: attendance/member/subscription/plan events mark Stats stale immediately and coalesce to at most one active request 3 seconds after the last event; an offline-sync batch emits one event. Reminders mark invalid without immediate refetch; financial mutations refresh only already-cached overlapping financial-summary ranges; store sale and expense create never refetch Stats.
- ACD-08 Cache-only widgets (six-month history, previous-month deltas, segment preview, top-category insight) cause 0 requests when rendered, scrolled into view, or switched between periods. Financial-mutation refreshes of already-cached overlapping summary entries are governed separately by ACD-07.
- ACD-09 With the Dashboard mounted, the single Cairo-midnight timer recomputes day/month keys; Stats is fetched once if the new key is uncached. With the Dashboard unmounted, no timer or request runs.

### Decisions

- ACD-10 rankPriorities is pure; table-driven tests cover every rule, ordering, ties, cap, role filtering, all-clear, brand-new, and missing data.
- ACD-11 Every priority has a working deep link with the right segment; invalid data never renders "NaN"/"undefined".
- ACD-12 Receptionist never receives or renders money/reminder priorities (assert absence in DOM).
- ACD-13 WhatsApp buttons appear only for allow-listed URLs.

### Performance

- ACD-14 Build analysis shows no chart.js, react-chartjs-2, or mock module in the overview route; route-specific JS within budget (or real number documented).
- ACD-15 CLS ≤ 0.05; skeleton heights match loaded heights (±4 px).
- ACD-16 Above-the-fold widgets are statically imported; only below-the-fold widgets are lazy and each lazy widget has its own Suspense fallback with a fixed-height skeleton.
- ACD-17 Profiler evidence: a financial refetch does not re-render priorities/attendance widgets.
- ACD-18 Lighthouse mobile ≥ 90 and LCP ≤ 2.0 s (lab, throttled) recorded, or deviation explained.

### Robustness & quality

- ACD-19 Failure isolation: stats 500 → money widgets still render; financial 403 → money widgets hide gracefully.
- ACD-20 Loading / query error(+Retry) / empty (onboarding vs all-clear) / last-updated ("updated HH:mm" + manual Refresh) states exist per widget.
- ACD-21 Accessibility: landmarks and heading order, keyboard order, AA contrast, meaning not by color alone, SVG text alternatives, counts not announced on every refresh.
- ACD-22 RTL + Arabic digits + dark/light verified.
- ACD-23 Quality: no fetching in components; no duplicated widget shell; domain/ has no React/Query imports; zero mock imports; lint + build + tests pass.
- ACD-24 Removed items (see file 02, register) are gone from UI, types, i18n and bundle.
- ACD-25 A render exception inside one widget is caught by its Widget Error Boundary; the fallback is accessible and all sibling widgets remain usable.
- ACD-26 A rejected lazy import is caught by the corresponding widget Error Boundary; Retry/reset is usable and does not reload the entire Dashboard.
- ACD-27 The Dashboard route has a Next.js route-level error.tsx safety boundary; no page-wide Suspense fallback blocks otherwise available widgets.

---

### 10. User stories

---

### Owner stories

- US-D1 As an Owner, I want a ranked list of what needs my attention today, each with one click, so I act instead of analysing.
- US-D2 As an Owner, I want to know if this month is profitable (revenue, expenses, net profit) at a glance.
- US-D3 As an Owner, I want overdue bills/licences surfaced on my dashboard.
- US-D4 As an Owner, I want to message expiring/expired/inactive members on WhatsApp within one or two clicks.
- US-D5 As an Owner, I want the dashboard to open instantly and not hammer the backend.
- US-D6 As an Owner, I want to see when the snapshot was last updated and refresh it myself; I do not need live updates.

### Receptionist stories

- US-D7 As a Receptionist, I want today's attendance and the member segments to contact, and never see money.
- US-D8 As a Receptionist, I want the dashboard to load in one request.

### Maintainer stories

- US-D9 As a developer, I want business rules in pure, tested functions so adding a rule never touches UI.
- US-D10 As a developer, I want cache rules and invalidation in one place so a new feature can't silently cause extra traffic.
- US-D11 As a reviewer, I want measurable budgets (requests, KB, vitals) so performance can't regress unnoticed.

---

### 11. Decisions discussed with the owner

- D1–D8 are resolved as recorded below. D9 is intentionally left exactly as originally interpreted; the owner asked not to change it.

---

### D1 — "vs last month" deltas on money KPIs — RESOLVED

- Cache-only. Show the previous calendar-month comparison only when that month's financial-summary entry is already cached, and only when This Month is selected.
- Never send a request solely to populate the comparison.
- If a backdated financial mutation affects November, refresh only already-cached financial-summary entries whose date ranges overlap the changed date, including the cached November month entry. Uncached historical months stay unfetched.

### D2 — Six-month Revenue / Expenses — RESOLVED

- Keep the six-month view as a lazy, cache-only text-based monthly summary, not a chart.
- Render month-by-month Revenue and Expenses in a readable list/table; use the exact shared money formatter.
- Show the section only when at least two monthly financial-summary entries are cached. Missing months are omitted/clearly shown as not loaded; never represented as zero.
- The section must cause zero requests and must not fetch any uncached month.

### D3 — Priority thresholds — RESOLVED

- PROFIT_WATCH_MIN_DAY = 10.
- ATTENDANCE_DROP_RATIO = 0.70 (yesterday is below 70% of the average of completed days).
- MAX_PRIORITIES = 5.
- Preserve the rule order already defined in §4.2: expiring → reminders-due → expired → net-loss → inactive → new-no-visit → quieter.
- Keep every threshold and the rule order in one config file.

### D4 — Stats freshness — RESOLVED

- No WebSockets, polling, focus/reconnect refetch, or work while the Dashboard is away/idle. Stats use a 30-minute mount-time stale safety net and 1-hour gcTime.
- Attendance/member/subscription/plan events mark Stats stale immediately; a trailing call refetches the active query once, 3 seconds after the last event. An offline-sync batch emits one event.
- One timeout while the Dashboard is mounted targets next Cairo midnight, recomputes day/month, and then reschedules. It does not claim/finalize an attendance day.
- Display `today_attendance` as “Checked in today (so far)” with “updated at HH:mm”. Never compare it to full-day averages or present past attendance-trend dates as final.
- Financial mutations refresh only already-cached overlapping financial-summary ranges; store sales and expense create never refetch Stats.

### D5 — Money display on KPIs — RESOLVED

- Use the shared exact-money formatter with two decimal places (for example 145,800.50 EGP). Never compact to K/M.

### D6 — Route trees — RESOLVED (clarification)

- Keep both existing paths. src/app/(dashboard) is the shared route group/layout that organizes the dashboard application routes; src/app/dashboard contains the Dashboard-specific URL route segment/pages.
- They are not duplicate route trees. Do not delete, merge, rename, or restructure either one.

### D7 — Period switcher — RESOLVED

- Keep the switcher with Today / This Week / This Month.
- It changes only the financial KPI range (Revenue, Expenses, Net Profit). Active-members, attendance, segment counts, priorities, and reminders do not change with this switch.
- Default selection is This Month. Period boundaries are calculated in the Cairo timezone and reuse the shared date utilities/Reports conventions. The week-start convention must follow the existing shared project convention; do not invent a different one.
- Each normalized {from,to} range has its own shared Reports query key. A cached range causes zero requests; an uncached selected range can cause one financial-summary request.

### D8 — BFF aggregate endpoint — RESOLVED

- Keep separate stats, financial-summary, and reminders queries. Do not introduce a BFF aggregate endpoint.

### D9 — Meaning of "use one the size" — UNCHANGED

- Keep the original interpretation: one simple, fixed layout; no configurable/resizable widgets. No additional change was requested.

---

### 12. Owner clarification — `today_attendance` and D4 freshness (2026-12-03)

- The frozen contract does not define whether Stats uses the Cairo calendar-day boundary, whether offline-synced check-ins are included or can revise past trend days, whether values count records or distinct members, or whether the value is computed at request time. These four backend questions remain open; the owner does not own the backend and is not providing a contract update.
- The owner explicitly approves displaying `today_attendance` as a live, unfinalized snapshot with the label “Checked in today (so far)” and an “updated at HH:mm” indicator. Do not compare it with full-day averages and do not present past trend dates as final.
- Freshness override to ADR-D05: no 2-minute TTL and no polling. Stats are valid until attendance/member/subscription/plan event, manual Refresh, or Cairo midnight. A 30-minute staleTime is only a safety net evaluated on mount; gcTime is 1 hour. Events mark stats stale immediately and coalesce active refetch to one trailing request after 3 seconds. Offline-sync batches emit one event.
- While mounted, one timeout targets next Cairo midnight and recomputes day/month; no timer-triggered work runs while away or idle. No other dashboard timers are permitted.