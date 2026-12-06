# Dashboard — Decisions, Removal Register & Implementation Log

- **Part A** — decision records (what, why, and why the alternatives lost). Binding for the AI; deviations must be logged as `ADR-Dxx (deviation)`.
- **Part B** — removal register (what gets deleted in the initialisation step and how to prove it is safe).
- **Part C** — implementation log, filled by the AI as it works (starts empty on purpose).

---

# Part A — Decision records

## ADR-D01 — Decision-first dashboard: a pure "priority engine"
**Decision:** The primary element is a ranked list of actions produced by a pure function over already-fetched data (rule registry: one small function per rule, thresholds in one config file).
**Why:** The project doc defines the dashboard as "what needs my attention now?". Pure rules are deterministic, unit-testable, free (no requests), and adding a rule never touches UI.
**Rejected:**
- *More charts/analytics* — information without action; costs bundle and requests.
- *Server-computed priorities* — the contract is frozen; no such endpoint.
- *AI-generated insights* — non-deterministic, costly, unverifiable on a finance/ops screen.
- *Rules inside components* — untestable, duplicated across widgets.

## ADR-D02 — One query per data source; no BFF aggregate endpoint
**Decision:** `stats`, `financial-summary`, and `reminders?status=due` are separate queries fired in parallel; each widget subscribes only to its own.
**Why:** Backend traffic of an aggregate would be identical (3 upstream calls). Separate queries keep keys shareable with Reports/Reminders/Communication, allow per-source invalidation, and isolate failures (a financial 403 must not hide stats).
**Rejected:**
- *BFF `/api/dashboard/overview` aggregate* — saves browser round-trips only; loses cache sharing, partial-failure isolation, and per-source freshness.
- *One mega hook returning everything* — every update re-renders every widget.

## ADR-D03 — Counts from `stats`; `members/segmented` only on intent
**Decision:** The dashboard never fetches `members/segmented` on load. It prefetches it on hover/focus/touchstart of a segment CTA, and may use it **cache-only** for a 3-member preview.
**Why:** The endpoint returns full, unpaginated member lists with messages and URLs — large and unnecessary for counts, which `stats` already gives. Intent-prefetch makes the next screen instant without paying for users who never click.
**Rejected:**
- *Fetch on load* — high payload, wasted for most visits.
- *Fetch only on click* — the communication page would show a loading state on every first open.
- *Polling* — constant traffic for no benefit.

## ADR-D04 — Month KPIs come from one `financial-summary` (full-month bounds)
**Decision:** Revenue, expenses and net profit = one `GET /reports/financial-summary` for the current Cairo month with `from` = first day and `to` = last day, using the Reports feature's own query-option factory (same key). This supersedes the Expenses pack's "dashboard reads the expenses monthly summary for the KPI total". The approved Dashboard composition has no expense-category widget, so the D4 cache-only category reader was removed in D5; Expenses continues to own its monthly-summary query and UI.
**Why:** One request gives three KPIs, depends on no other screen being built, and the full-month bounds keep the key stable all month so the Reports page can share it.
**Rejected:**
- *Expenses monthly-summary + a separate revenue source* — two sources, two requests, possible disagreement.
- *`to` = today* — key changes daily → a refetch every day for no gain.
- *Multiple periods (today/week/month)* — each period is another request.

## ADR-D05 — Freshness tiers and Cairo-day keys
**Decision (revised by owner for D4):** Dashboard Stats use a 30-minute `staleTime` only as an away safety net evaluated on mount, a 1-hour `gcTime`, and a Cairo-date key (never sent to the API). Stats otherwise become stale on attendance/member/subscription/plan events, manual Refresh, or Cairo midnight. An event marks cached Stats stale immediately and schedules one trailing refetch of active Stats after 3 seconds. A single timeout while the Dashboard is mounted recomputes Cairo day/month at midnight; it does not run while away. Financial summaries use `Infinity` + event invalidation, `gcTime` 2 h; due reminders use `Infinity`, `gcTime` 30 min, and a Cairo-date key. Dashboard snapshot queries do not refetch on focus or reconnect. Communication-owned segmented-member queries retain that feature's shared query defaults.
**Why:** There is no 2-minute TTL and no polling. The owner-approved live, unfinalized attendance snapshot is refreshed by known local events, explicit refresh, the next Cairo day key, or the mount-time safety net. No request runs while the Dashboard is away or idle.
**Rejected:**
- *2-minute TTL* — superseded by the owner-approved event and midnight policy.
- *Refetch on focus/reconnect* — automatic requests are not wanted.
- *Websockets/polling* — over-engineering; no contract support.
- *`day` as a request param* — violates the contract (stats has no params).

## ADR-D06 — Central invalidation registry (events → keys)
**Decision:** `src/shared/api/invalidation.ts` exports one function per domain event; mutations call it in `onSuccess`. Stats invalidation is `refetchType:'none'` followed by a coalesced trailing active refetch after 3 seconds. Financial mutations explicitly refresh only cached overlapping financial-summary entries. Existing scattered invalidations are migrated; wasteful ones are removed.
**Why:** A single registry is auditable and testable. It prevents per-record Stats request bursts while refreshing the active snapshot once per event burst.
**Rejected:**
- *Leave as is* — drift and unnecessary refetches.
- *Invalidate whole roots (`['dashboard']`, `['reports']`) everywhere* — broad refetch.
- *Manual `setQueryData` patches* — fragile, duplicates backend logic.

## ADR-D07 — Remove chart.js from the dashboard; use tiny SVG components
**Decision:** The dashboard uses dependency-free SVG components (`MiniBars`, `Sparkline`) with pure geometry helpers. `chart.js`/`react-chartjs-2` stay installed for Expenses/Reports.
**Why:** The dashboard needs a 7-bar chart and an optional small trend — a few KB of SVG, no canvas, no registration cost, themeable with CSS variables, accessible with text alternatives.
**Rejected:**
- *Keep chart.js (lazy)* — still tens of KB on the landing route, plus init cost.
- *Recharts/visx/other libs* — larger or comparable, new dependency.
- *Canvas by hand* — harder to make accessible and RTL-correct.

## ADR-D08 — Static imports above the fold; lazy + visible-only below; per-widget skeletons
**Decision:** Header, priorities, KPI row and action center are statically imported. Attendance and money trend load lazily when near the viewport. Each widget has its own fixed-height skeleton; there is no whole-page skeleton.
**Why:** Today every section is lazy, creating chunk waterfalls and flicker on the critical path. Fixed heights give CLS ≈ 0; independent widgets paint as soon as their data arrives.
**Rejected:**
- *Lazy everything (current)* — extra round-trips before first content.
- *SSR prefetch + hydration* — tokens are HttpOnly cookies refreshed in the browser; refreshing on the server inside render is unsafe/complex.
- *Whole-page skeleton* — blocks fast widgets behind slow ones.

## ADR-D09 — Landing prefetch at the composition root
**Decision:** `AuthProvider` takes an optional `onAuthenticated(user)` callback (login and session restore); `Providers` wires it to `prefetchDashboard(queryClient, role)`.
**Why:** The dashboard is the landing route; starting its 1–3 requests before the route mounts removes request latency from the critical path, while keeping `auth` independent of `dashboard`.
**Rejected:**
- *Nothing (fetch on mount)* — the request starts after route code loads.
- *Next link prefetch* — fetches code, not data.
- *`auth` imports `dashboard`* — inverted dependency.

## ADR-D10 — Remove widgets and fields the contract cannot support
**Decision:** Delete membership distribution, recent activity feed, hourly attendance, capacity limit/percentage, peak hours, total members, gym tier/timezone, period switcher, demo empty-mode toggle, mock data, and fake delta strings.
**Why:** Fabricated data on a finance/ops screen is worse than less data; some of these would need several extra requests with no single endpoint.
**Rejected:** *Keep mocks "for later"* (ships fiction); *fabricate from other endpoints* (traffic and inconsistency); *disable and grey out* (clutter).

## ADR-D11 — Layered feature structure and dependency direction
**Decision:** `api/` (query options) → `domain/` (pure) → `hooks/` (cache→view-model via `select`) → `components/` (dumb + widgets) → `screens/` (composition). `domain` has no React/Query imports. No component fetches. The dashboard may import other features' `api/` factories; nothing imports the dashboard.
**Why:** Testability, reuse, and a single place per concern; prevents the cycle of features importing each other's UI.
**Rejected:** *Logic in components* (the current mock screens); *a shared "everything" folder* (premature coupling); *duplicate fetchers per feature* (two keys → two requests).

## ADR-D12 — Shared Cairo-date and money utilities
**Decision:** `cairoDate` and exact `money` utilities live in `src/shared/utils/` and are used by Expenses and the dashboard (the Expenses pack's Prompt 2 places them there).
**Why:** Two copies of timezone/money logic would drift — the classic source of finance bugs.
**Rejected:** *Each feature owns its copy*; *a date library plugin* (extra bytes; `Intl` with an explicit time zone is enough).

## ADR-D13 — Leave the two route trees untouched
**Decision:** `src/app/(dashboard)/*` and `src/app/dashboard/*` are not modified; report the duplication.
**Why:** Deleting one could break links, guards or layouts and is outside this feature; needs the owner's confirmation (D6).
**Rejected:** *Silently delete the "legacy" tree.*

## ADR-D14 — Test strategy: reuse the Expenses tooling
**Decision:** Vitest + RTL + MSW (from the Expenses pack, Prompt 1). Pure `domain/` gets table-driven tests; request-count tests use a real `QueryClient`, MSW hit counters, and unmount/remount to simulate navigation; the registry gets a matrix test; bundle/vitals are verified with build output and Lighthouse (documented numbers).
**Rejected:** *Mocking `useQuery`* (tests the mock); *manual-only* (cache/perf regressions are silent).

## ADR-D15 — Attendance is explicitly unfinalized
**Decision:** Display `today_attendance` as “Checked in today (so far)” with an “updated at HH:mm” indicator. Treat it as a live, unfinalized snapshot without claiming a Cairo-day boundary, offline-sync inclusion, rollover, or finality guarantee. Never compare it with full-day averages; completed trend dates alone feed comparisons. Do not present past `attendance_trend` dates as final.
**Why:** The frozen contract describes daily attendance in general but does not define the Stats field's exact semantics. The owner explicitly approved snapshot-only display.
**Open backend questions:** (1) Is the Stats boundary the Cairo calendar day? (2) Does it include offline-synced check-ins, and can sync revise past trend days? (3) Does it count attendance records or distinct members? (4) Is it computed at request time?

## ADR-D16 — Event-coalesced freshness and one mounted midnight timer
**Decision:** No 2-minute TTL, polling, focus/reconnect refresh for Dashboard snapshot queries, or background activity while away/idle. Stats use `staleTime: 30 minutes` only as a mount-time safety net and `gcTime: 1 hour`. Attendance/member/subscription/plan events mark stats stale immediately and coalesce active refetch to one trailing call 3 seconds after the last event; an offline-sync batch emits one event. While mounted, one timeout targets the next Cairo midnight and recomputes day/month when it fires and on mount. The event-coalescing timeout is scheduled only in response to a mutation event; no periodic timer runs.
**Why:** This implements the owner's explicit freshness decision while retaining stable day-key rollover and bounding event-triggered traffic.
**Overrides:** This decision supersedes the older D4 text forbidding a mounted midnight timer and requiring zero Stats requests from attendance events. No timer-triggered work occurs while away/idle. Communication-owned segmented-member queries keep the communication feature's query defaults and are not part of the Dashboard snapshot refresh policy.

---

# Part B — Removal register (done in Prompt D1; the app must keep running)

Rule: for every item, **grep the whole repo first**; delete only if nothing else uses it; otherwise keep and report. Nothing here touches other features' behaviour.

| # | Item | Why | Proof of safety |
|---|---|---|---|
| R1 | Demo "empty mode" toggle (header props, buttons, 350 ms fake loader) | Demo-only | No imports outside dashboard |
| R2 | Hard-coded default user name in the header | Fiction | — |
| R3 | `selectedPeriod` state and period switcher | Not wired; extra requests (D7) | Unused |
| R4 | `MembershipDistributionChart` + its mock data and i18n keys | No endpoint (ADR-D10) | Not imported elsewhere |
| R5 | `RecentActivityFeed` + mock data and i18n keys | No endpoint | Not imported elsewhere |
| R6 | Hourly attendance, capacity limit/percentage, peak hours, `changeVsLastWeek` strings | No data in contract | Dashboard-only |
| R7 | `totalMembers` KPI, `gymInfo.tier/timezone`, fake `change` strings | No data in contract | Dashboard-only |
| R8 | `mockEmptyDashboardData` and unused exports | Dead | grep |
| R9 | Mock dashboard stats and financial values | No dashboard mock remains after D5 | D5 source search + tests |
| R10 | Unused i18n keys of removed widgets (en + ar) | Dead text | grep across app, remove only if unused everywhere |
| R11 | `DashboardSkeleton` (whole page) | Replaced by per-widget skeletons in D5 | removed in D5, not D1 |
| R12 | Dashboard chart components using chart.js | Replaced by SVG in D5 | removed in D5, not D1 |

**Keep (do not remove):** `chart.js` and `react-chartjs-2` packages (Expenses/Reports use them — verify with grep and report), `DashboardFeatureRoutes` (shared tab navigation for other pages), the stubs `dashboard/pages/PlansPage.tsx` and `StorePage.tsx` and `screens/plans|store` (not part of this feature — report only), both route trees (ADR-D13).

---

# Part C — Implementation log (to be filled by the AI)

> Append one entry per prompt immediately after finishing it. Be factual; never claim a command ran if it didn't.

```
## Prompt D<n> — <title>             (date/time)
Status: done | partial | blocked
Files created / modified / deleted:   path — what and why
Commands run:                         command → result (key output)
Metrics (when relevant):              requests counted, bundle KB before/after, vitals
Acceptance criteria covered:          ACD-xx → how verified (test name / manual steps)
Removal register items closed:        R-x …
Deviations:                           none | ADR-Dxx (deviation) …
Open issues / questions for the owner:
```

### Log

## Prompt D1 — Dashboard initialization and removals (2026-12-02)
Status: partial — D1 cleanup completed; clean install and standard production build remain blocked by existing environment/type errors.

Files created / modified / deleted:
- Modified `screens/overview/constants/mockDashboardData.ts` — kept only contract-shaped stats, seven daily trend points, and selected-period financial-summary decimal strings.
- Modified `screens/overview/hooks/useDashboardData.ts`, `components/DashboardOverviewHeader.tsx`, `components/StatsCards.tsx`, `components/AttendanceChart.tsx`, `components/RevenueExpenseChart.tsx`, and `screens/overview/index.tsx` — removed demo/fabricated data, kept period selector and real empty state, rendered contract-supported data.
- Modified `screens/overview/hooks/useDashboardExpenseData.ts` — monthly expense summaries are cache-only (`enabled: false`); removed the Owner monthly-summary network request.
- Deleted `components/MembershipDistributionChart.tsx` and `components/RecentActivityFeed.tsx` after whole-repository usage searches found no callers outside their own files.
- Modified `src/shared/i18n/locales/en.json` and `ar.json`; modified this log.

Commands run:
- `npm test` → 9 test files, 48 tests passed.
- `npm run lint` → passed; 13 existing warnings, down from the recorded baseline of 17; no remaining dashboard warnings.
- `git diff --check` → passed; both locale JSON files parsed successfully.
- `npm ci` → failed twice with Windows EPERM while unlinking the in-use LightningCSS binary. `npm install --package-lock=false` restored dependencies; package-lock SHA256 was unchanged (`6B43DFC195D32B885C93C10479600153E839A5C29F5040ADD4908750A8CEA81F`). This was not a successful clean install.
- `npm run build` → Next compiled, then TypeScript failed on pre-existing errors in attendance, auth, shared pagination, and test setup; no dashboard TypeScript errors remained. The baseline build had the same unrelated failure.
- Isolated measurement build, `npm run build -- --webpack`, using a temporary copy and `typescript.ignoreBuildErrors: true` → generated all 41 static pages, including `/dashboard/overview`. This is measurement-only, not a passing standard build.
- Follow-up verification (2026-12-03): `npm ci` succeeded (259 packages installed; npm reported one moderate advisory). `npm test` passed (9 files, 48 tests); `npm run lint` passed with 13 existing warnings and none in the dashboard; locale JSON parsing and `git diff --check` passed. A post-install `npm run build` compiled, then failed on the same baseline TypeScript-check problem (104 diagnostics, 0 in `src/features/dashboard`). The route-size measurements below are unchanged; the only additional change since those measurements is deleting the unused `peakHours` locale key from both languages.

Baseline metrics and comparison:
- Baseline overview first-load JS: 1,066,262 bytes (1,041.27 KiB; 34 chunks); route-only JS: 70,973 bytes (69.31 KiB; 5 chunks).
- Post-D1 overview first-load JS: 1,047,107 bytes (1,022.57 KiB; 34 chunks); route-only JS: 55,466 bytes (54.17 KiB; 5 chunks).
- Deltas: first-load reduced by 19,155 bytes (18.70 KiB, 1.80%); route-only reduced by 15,507 bytes (15.14 KiB, 21.85%). Same HTML-script method in both measurement builds: route-only means overview script assets not common to all 12 static `/dashboard/*` pages. No analyzer or dependency was added.
- Build manifests show shared Mantine core/date style entries and lazy chunks for the dashboard widgets. The overview uses Next/React, Mantine, TanStack Query, i18next, and react-icons; its lazy chart widgets use `react-chartjs-2`/`chart.js`. The latter packages remain installed: Reports uses `RevenueStreamsChart`, `FinancialTrendChart`, and `ExpensesBreakdownChart`; Expenses uses `ExpenseCategoryChart`.
- Lighthouse was unavailable (no Lighthouse command/binary installed), so Performance, LCP, CLS, and INP were not measured.
- Baseline dashboard source line counts: `api/dashboardQueries.ts` 11; `pages/OverviewPage.tsx` 2; `pages/PlansPage.tsx` 2; `pages/StorePage.tsx` 2; `screens/DashboardFeatureRoutes.tsx` 52; overview `AttendanceChart.tsx` 325, `DashboardEmptyState.tsx` 118, `DashboardOverviewHeader.tsx` 114, `DashboardSkeleton.tsx` 145, `MembershipDistributionChart.tsx` 195, `RecentActivityFeed.tsx` 180, `RevenueExpenseChart.tsx` 48, `SegmentCounters.tsx` 197, `StatsCards.tsx` 91, `mockDashboardData.ts` 278, `useDashboardData.ts` 27, `useDashboardExpenseData.ts` 49, overview `index.tsx` 93; `screens/plans/index.tsx` 55; `screens/store/index.tsx` 20; `__tests__/expenseWidgets.test.ts` 18.

Removal register outcomes:
- R1 closed: removed dashboard demo toggle and fake 350 ms loader. The `demoToggle`, `showLiveData`, and `testEmptyState` translations remain because `ReportsHeader` uses them.
- R2 closed: removed the hard-coded “Captain Ahmed”; the header renders the authenticated name as text, or no name when absent.
- R3 retained per owner decision D7 and the explicit D1 instruction: Today / This Week / This Month remains scoped to owner financial KPIs and currently selects mock summaries; D5 will connect approved financial ranges. It creates no request in D1.
- R4/R5 closed: removed membership-distribution and recent-activity components and their now-unused translations.
- R6 closed: removed hourly attendance, capacity/peak-hour widgets, and fabricated trend/delta values; retained the seven-day attendance trend and today snapshot.
- R7 closed: removed unsupported total-members, gym-tier/timezone, and change/delta fields.
- R8 closed: removed the fake empty-mode dataset and unused hook exports; retained `DashboardEmptyState` for a genuine empty response.
- R9 closed: mock stats now contain only `active_members`, `today_attendance`, four segmentation counts, and seven `{date,total}` points; period summaries use the frozen financial-summary fields and decimal strings.
- R10 closed: removed app-unused dashboard keys from both locales: `totalMembers`, `totalMembersDesc`, `activeSubscribersDesc`, `peakHoursLabel`, `monthlyRevenue`, `netProfit`, `vsLastMonth`, `vsLastWeek`, `capacityLimit`, `netMargin`, `latestMonthRevenue`, `membershipDistribution`, `expiringWarning`, `recentActivity`, `recentActivitySubtitle`, `peakHours`, `peakOperatingWindow`, `capacityNow`, `average`, and `busiestDay`. Added localized labels for the retained period selector and chart states.
- R11 and R12 intentionally retained: `DashboardSkeleton.tsx` remains in the repo; chart.js widgets remain.
- Protected files were not changed: `DashboardFeatureRoutes`, Plans/Store pages and screens, and either route tree. `src/app/(dashboard)` remains the shared route-group layout for its routes; `src/app/dashboard` owns the explicit `/dashboard/*` URL tree. They have distinct responsibilities.

Acceptance criteria covered:
- ACD-24 → R1–R10 closed or justified above; lint is better than baseline; tests pass; the measurement build generated `/dashboard/overview`. Standard build and clean-install caveats are recorded explicitly.

Deviations:
- ADR-D10 (deviation): retained the period switcher despite its removal-register wording, following owner decision D7 and the direct D1 instruction to keep it. The D1 selector changes mock values only; no extra request path was added.

Open issues / questions for the owner:
- None required to complete D1. D5 must replace mock financial selection with the approved normalized Cairo date ranges.

## Prompt D2 — Dashboard domain layer (2026-12-03)
Status: done.

Files created:
- `src/features/dashboard/types.ts` — contract-shaped stats, financial-summary, reminder, role, segment, CTA, and priority types.
- `src/features/dashboard/domain/config.ts` — all priority thresholds and rule order.
- `src/features/dashboard/domain/attendance.ts` — seven-day Cairo window, missing-day zero fill, partial-today marker, completed-day average, and minimum-observation state.
- `src/features/dashboard/domain/financial.ts` — exact minor-unit financial view-model; negative net profit is supported without floating-point arithmetic; malformed values return a typed invalid result.
- `src/features/dashboard/domain/financialPeriods.ts` — normalized Today / This Week / This Month date bounds.
- `src/features/dashboard/domain/urls.ts` — allow-listed segment/reminder/expense targets and strict HTTPS `wa.me` URL validation.
- `src/features/dashboard/domain/priorities/types.ts`, `rules.ts`, and `rankPriorities.ts` — pure rule registry, reminder summary, role/data filtering, severity/order/magnitude ranking, cap, and explicit result states.
- `src/features/dashboard/__tests__/{attendanceDomain,financialDomain,financialPeriods,dashboardUrls,prioritiesDomain}.test.ts` — focused table-driven domain tests.

Commands run:
- `npm test` → 14 test files, 95 tests passed.
- `npm run lint` → passed; 13 existing warnings, all outside `src/features/dashboard`.
- `npx tsc --noEmit --pretty false` → repository has pre-existing diagnostics; dashboard diagnostic filter returned 0.
- `git diff --check` → passed.
- Domain purity search for React, TanStack Query, i18next, Mantine, and `fetch` under `domain/` → no matches.

Implemented rule table:

| Order | Rule | Severity | Roles | Trigger / required data |
|---:|---|---|---|---|
| 1 | expiring | high | owner, receptionist | `segmentation.expiring > 0` |
| 2 | reminders-due | high | owner | At least one reminder due today or overdue; reports separate counts and earliest title |
| 3 | expired | high | owner, receptionist | `segmentation.expired > 0` |
| 4 | net-loss | medium | owner | Valid negative monthly net profit from Cairo day 10 |
| 5 | inactive | medium | owner, receptionist | `segmentation.inactive > 0` |
| 6 | new-no-visit | medium | owner, receptionist | `segmentation.new > 0` |
| 7 | quieter | low | owner, receptionist | Yesterday < 70% of the six completed-day average; at least 4 observed completed dates |

Clarifications recorded: This Week starts Saturday (no existing Reports week-boundary convention was present); `MIN_TREND_DAYS=4` (the design named the setting without assigning a value). Both decisions were confirmed by the owner during D2. Other approved thresholds are `PROFIT_WATCH_MIN_DAY=10`, `ATTENDANCE_DROP_RATIO=0.70`, and `MAX_PRIORITIES=5`.

Acceptance criteria covered:
- ACD-10 → rule on/off and boundaries, ordering/ties/cap, role filtering, source failures, all-clear, and brand-new outcomes tested.
- ACD-11 → segment, reminder, and expense CTA targets tested; malformed money stays typed-invalid and exact.
- ACD-12 → receptionist receives no financial/reminder priority.
- ACD-13 → allow-list tests cover HTTPS `wa.me`, `javascript:`, HTTP, other/lookalike hosts, credentials, empty, null, and undefined.
- ACD-23 (domain purity portion) → no framework, network, or i18n runtime imports in `domain/`; no UI changed.

Deviations: none.
Open issues / questions for the owner: none.

## Prompt D3 — Dashboard BFF routes (2026-12-03)
Status: done.

Initial route inventory:

| Backend endpoint | Before D3 | Result |
|---|---|---|
| `GET /dashboard/stats` | Generic `[...path]` catch-all; no dedicated authorization or parameter policy | Added dedicated owner/receptionist handler; drops all query parameters |
| `GET /reports/financial-summary` | Generic `[...path]` catch-all; no dedicated authorization or validation | Added dedicated owner-only handler; requires and forwards only valid `from` and `to` |
| `GET /reminders` | Generic `[...path]` catch-all; no dedicated authorization or status validation | Added dedicated owner-only handler; allows optional `status=due|upcoming` only |
| `GET /members/segmented` | Generic `[...path]` catch-all; `/api/members` only handles the root path | Added dedicated owner/receptionist handler; drops all query parameters |

No reminders or communication feature route already owned these BFF paths, so no duplicate route was introduced.

Files created / modified:
- `src/app/api/dashboard/stats/route.ts`, `src/app/api/reports/financial-summary/route.ts`, `src/app/api/reminders/route.ts`, and `src/app/api/members/segmented/route.ts` — dedicated role-checked GET handlers, explicit no-store 405s for other supported methods, exact forwarding allow-lists, and no-store proxy responses.
- `src/server/backend/routeResponses.ts` — shared no-store and GET-only 405 response helpers.
- `src/shared/i18n/locales/en.json` and `ar.json` — localized `reminders.errors.statusInvalid` validation key.
- `src/app/api/dashboard/__tests__/routes.test.ts` — real-Request route tests with mocked session and upstream fetch.

Proxy behavior:
- Reused the existing additive `proxyBackendRequest({ search })` option; `src/server/backend/api-client.ts` was not changed.
- The new handlers pass a sanitized query string (including `''` to drop all incoming params). Existing Plans behavior remains unchanged: the D3 test confirms its raw `?day=kept` search still forwards.
- Upstream status, status text, body, and content type are preserved; the response cache policy is forced to `no-store`.

Exact allow-lists:
- Stats: owner/receptionist; no query parameters.
- Financial summary: owner only; exactly one real `from` and one real `to`, `from <= to`; no other query fields forwarded.
- Reminders: owner only; absent status or exactly one of `due` / `upcoming`; no other query fields forwarded.
- Segmented members: owner/receptionist; no query parameters.

Commands run:
- `npx vitest run src/app/api/dashboard/__tests__/routes.test.ts` → 25 tests passed.
- `npm test` → 15 test files, 120 tests passed.
- `npm run lint` → passed; existing warnings remain outside the new route/helper files.
- `npx tsc --noEmit --pretty false` → repository has pre-existing diagnostics; D3 route/helper/test diagnostic filter returned 0.
- Both locale JSON files parsed successfully; `git diff --check` passed.

Acceptance criteria covered:
- ACD-02 (server half) → receptionist has only the allowed stats/segmented routes; money and reminders are owner-only.
- SD-1 → early receptionist 403 for financial/reminders with no upstream fetch.
- SD-2 → strict per-route query allow-lists; invalid dates/status and reversed ranges return the shared 422 shape without fetch.
- SD-8 → no-store on successful, denied, validation, method-not-allowed, and upstream responses.

Deviations: none.
Open issues / questions for the owner: none.

## Prompt D4 — Data layer and cache policy (2026-12-03; completed after owner clarification)
Status: done. The owner approved treating attendance as a live, unfinalized snapshot and specified the freshness policy recorded in revised ADR-D05, ADR-D15, and ADR-D16. This resolves the product decision needed to proceed; it does not assert undocumented backend finalization semantics.

Files created / modified:
- Added `src/features/dashboard/api/dashboardQueries.ts` and Dashboard hooks under `src/features/dashboard/hooks/` for the shared stats, selected/full-month financial, due-reminder, priority, explicit-refresh, clock, and segmented-intent flows.
- Added cache-only readers for previous-month financial delta, six-month history, segmented-member preview, and monthly expense category. These use disabled queries and report `not-loaded` rather than synthesizing zeroes. D5 removed the category reader because the approved UI has no expense-category widget.
- Added `src/shared/api/invalidation.ts`; migrated mutation-success invalidation in attendance, members, plans, subscriptions, store, expenses, reminders, and communication query modules.
- Updated the Reports, Reminders, and Communication query modules to expose their owned reusable query-option factories/keys. Dashboard does not redefine these shared cache identities.
- Updated `AuthProvider`, `Providers`, and the permissions map for authenticated landing prefetch, QueryClient clearing at login/logout, and owner-only money/reminder queries.
- Added `src/shared/utils/date.ts`/clock support and dashboard query, invalidation, and AuthProvider tests. Updated the design and decision records with the owner-approved attendance wording and freshness override. The overview's mock-driven visual rendering remains for D5; this prompt did not wire the new hooks into the UI.

Cache and request policy:

| Source | Key / request | Freshness and retention | Who can fetch |
|---|---|---|---|
| Stats | `['dashboard','stats',{day}]`; Cairo day is key-only; `GET /dashboard/stats` has no query string | 30-minute mount-time safety net; 1-hour GC; no focus/reconnect refresh | Owner and receptionist |
| Financial summary | Reports-owned `['reports','financial-summary',{from,to}]`; normalized Cairo dates; month default | `staleTime: Infinity`; 2-hour GC | Owner |
| Due reminders | Reminders-owned due key includes status and Cairo day; request sends `status=due` | `staleTime: Infinity`; 30-minute GC | Owner |
| Segmented members | Communication-owned `['communication','segmented-members',{}]` key/factory | Communication/app defaults: 5-minute `staleTime`, 30-minute `gcTime`; focus refetch disabled by the shared QueryClient; reconnect behavior remains the communication default | Intent action; owner/receptionist according to the existing communication query |
| Previous month / six-month history | Reports-owned financial-summary keys, one normalized `{from,to}` key per month | Same `Infinity` / 2-hour policy; queries are disabled and cache-only | Never fetch from Dashboard readers |

Financial period ranges use Cairo calendar boundaries and the Reports convention (Saturday week start). `This Month` shares the full-month query key. The selected period affects only the financial KPI query. Dashboard snapshot queries disable focus/reconnect refetch; the shared communication segmented query retains its feature defaults. No polling, `refetchInterval`, or storage was added. The Dashboard clock has one timeout while mounted, and the Stats coalescing timeout is created only after a mutation event; both are cleaned up or absent while idle/unmounted.

Invalidation migration:

| Mutation event | Before | After |
|---|---|---|
| Attendance check-in | Broad attendance, Dashboard, and member invalidations per mutation | Invalidate attendance; invalidate member/segmented data only when segment membership may change; mark Stats stale immediately and coalesce an active Stats refresh to one trailing request 3 seconds after the last event |
| Member create/update/delete | Scattered member/subscription/Dashboard invalidations | Central member policy; member refresh is skipped for mutation cases that already have current member data; subscription/segmented caches updated as appropriate; Stats marked stale and coalesced |
| Plan change | Broad plan, subscription, member, and Dashboard invalidations | Invalidate plans/subscriptions, mark segmented members stale without immediate fetch, and mark Stats stale with the same coalesced refresh |
| Subscription create/renew | Broad subscription/member/Dashboard/Reports invalidations | Invalidate subscription/member data, mark segmented members stale, mark Stats stale, and refresh only already-cached Reports ranges overlapping the transaction date |
| Reminder change | Broad reminder-root invalidation | Mark due and reminder-list entries stale with `refetchType: 'none'` |
| Message-template change | Broad communication and member invalidations | Invalidate only the communication templates query |
| Expense create | Broad expenses, Reports, and Dashboard invalidations | Invalidate expense list and overlapping cached expense summaries; refresh only already-cached overlapping Reports financial ranges; no Stats refetch |
| Store-product create | Broad store-root invalidation | Invalidate the store-products query |
| Store sale create | Broad store, Reports, and Dashboard invalidations | Invalidate store data and refresh only already-cached overlapping Reports financial ranges; no Stats refetch |

Date overlap uses valid mutation input/response dates already available to each mutation. If no valid transaction date/range is available, no Reports range is fetched. The registry never creates an uncached historical query and includes inactive cached financial queries in an overlapping refresh. `useSyncAttendanceMutation` is wired to emit one `attendanceChanged` event per successful offline-sync batch, not one per check-in; the 50-record batch test verifies one trailing Stats request. All existing mutation sources in the migrated feature list are wired to the registry; no mock-owned mutation event is pending. The dashboard screen remains mock-driven until D5, so consuming these hooks in the overview UI is still pending D5, not a D4 mutation-wiring gap.

Hooks and authorization:
- Fetching hooks: stats; full-month and selected-range financial summary; due reminders; priorities (composes only enabled/successful sources); explicit Refresh (visible active Dashboard sources only); segment-intent prefetch; and `prefetchDashboard` (1 source for receptionist, 3 for owner).
- Cache-only hooks: previous-month delta, six-month financial history, and segmented preview. They never start requests on render, scroll, or period changes and react when another consumer fills their cache entries.
- Money and reminder queries require an authenticated owner. Receptionists never request either. A 403 disables/hides the owner money result without retrying.

Commands run:
- `npx vitest run src/features/dashboard/__tests__/invalidation.test.tsx src/features/dashboard/__tests__/queryLayer.test.tsx src/features/auth/__tests__/AuthProvider.prefetch.test.tsx` → 3 files, 19 tests passed.
- `npx vitest run src/features/dashboard/__tests__/invalidation.test.tsx` → 1 file, 8 tests passed, including idle=0, five events within 3 seconds=1, and 500 events=1.
- `npm test` → 18 files, 144 tests passed after the review tests were added.
- `npm run lint` → passed with 13 warnings in existing unrelated files; no D4 files were reported.
- `npx tsc --noEmit --pretty false` → failed on generated `.next/dev/types/validator.ts` references to deleted `src/app/(dashboard)` pages in the current worktree and other repository type errors, including the existing Mantine theme error in `Providers.tsx`. No D4 dashboard diagnostics were reported by filtering the output.
- `git diff --check` → passed after this log update.

Request-policy proof:
- `rg "setInterval|refetchInterval" src/features/dashboard` → no implementation matches; the only `refetchInterval` match is the test asserting the Stats options do not define it.
- `rg "refetchOnMount\\s*:\\s*false"` across Dashboard and its shared query factories → no matches. The shared QueryClient explicitly sets `refetchOnMount: true`; Dashboard leaves the default intact.
- `refetchOnWindowFocus` is false in the Dashboard snapshot factories / reminders factory and in the shared QueryClient default. The communication-owned segmented query uses that focus-disabled shared default; its reconnect policy remains the communication/app default.
- The MSW Stats handler records `request.url.search`; the owner request test asserts the captured value is exactly `''`.
- Request counts asserted by the tests: owner cold load = 3 (Stats, financial summary, due reminders); receptionist cold load = 1 (Stats); unmounted/idle for 31 minutes = 0; five attendance events within 3 seconds (spanning 2 seconds), followed by the 3-second quiet window = 1 trailing Stats request. A separate 500-event burst also produces exactly 1.

Acceptance criteria covered:
- ACD-01/02 → owner cold mount makes exactly 3 requests; receptionist makes 1 and never requests financial/reminder sources; auth-not-ready makes none.
- ACD-03/06 → cache reuse/remount and landing prefetch reuse produce no duplicate requests; stats do not time-refetch while mounted after the safety-net interval. The cached financial-period switch produces 0 additional requests.
- ACD-04/05 → no segmented request without intent; hover/focus/touch deduplicate to one request and the communication consumer reuses it.
- ACD-07 → five attendance events within 3 seconds and 500 attendance events each coalesce to one trailing active Stats request; an offline-sync batch produces one event; snapshot invalidations do not immediately fetch Stats/reminders; store/expense events do not fetch Stats; financial changes refresh only cached overlapping ranges, active or inactive.
- ACD-08 → cache-only readers initiate zero requests, expose not-loaded gaps, and react to cache population; financial mutation overlap refresh is exercised separately through the central registry.
- ACD-09 → Cairo midnight changes the key and fetches the new key once, with no background timer while unmounted.

Open backend contract questions (not blockers for the owner-approved unfinalized display):
- Is the Stats boundary the Cairo calendar day?
- Are offline-synced check-ins included, and can sync revise past trend days?
- Does `today_attendance` count attendance records or distinct members?
- Is the aggregate computed at request time?

No client-side attendance aggregation, per-check-in Dashboard request, polling, or end-of-day scheduler was introduced.

## Prompt D5 — UI composition and widget resilience (2026-12-03)
Status: partial — dashboard implementation, tests, and lint pass; the production build reaches compilation but is blocked in the repository-wide TypeScript phase by existing non-dashboard diagnostics.

Files created:
- `src/shared/components/ui/dashboard/{tokens.css,WidgetCard.tsx,StatCard.tsx,PeriodSwitcher.tsx,WidgetState.tsx,MiniBars.tsx,WidgetErrorBoundary.tsx}` — shared frame, KPI, period, state, chart geometry, and widget recovery primitives. Theme variables and common widget styles live in one tokens stylesheet.
- `src/features/dashboard/screens/overview/widgets/{DashboardHeader,PriorityList,KpiRow,ActionCenter,AttendanceMini,MonthlyFinancialSummary}.tsx` — independent data-owning widgets.
- `src/features/dashboard/screens/overview/LazyWidgetSlot.tsx` — visible-only lazy slots with fixed-height skeletons and lazy-import retry/remount behavior.
- `src/app/dashboard/overview/error.tsx` — Dashboard overview route recovery boundary.
- `src/features/dashboard/__tests__/overviewWidgets.test.tsx` — role, source failure, cache-only, period, CTA, render-boundary, lazy retry, route recovery, Arabic, and SVG tests.

Files modified:
- `src/features/dashboard/screens/overview/index.tsx` — composition/order only; static above-the-fold widgets, separate widget boundaries, owner-only lazy trends.
- `src/features/dashboard/hooks/useDashboardFinancialHistory.ts` — cache-only history now distinguishes cached 403 responses so money summaries hide consistently.
- `src/features/dashboard/__tests__/queryLayer.test.tsx` — cache-only coverage now targets only readers used by the approved Dashboard widgets.
- `src/shared/i18n/locales/en.json`, `src/shared/i18n/locales/ar.json` — new localized overview, state, priority, and widget labels; removed superseded mock-widget keys after usage searches. Reports-only demo labels and the shared navigation welcome key remain.
- `src/app/globals.css` — imports the shared dashboard token stylesheet.
- This implementation log and the removal register.

Files deleted:
- `screens/overview/constants/mockDashboardData.ts`, `hooks/useDashboardData.ts`, and unused `hooks/useDashboardExpenseData.ts`.
- `hooks/useDashboardExpenseCategory.ts` and `__tests__/expenseWidgets.test.ts` — no Dashboard expense-category widget remains; Expenses has its own query and money utility tests.
- Replaced overview components: `AttendanceChart.tsx`, `RevenueExpenseChart.tsx`, `DashboardSkeleton.tsx`, `DashboardEmptyState.tsx`, `DashboardOverviewHeader.tsx`, `SegmentCounters.tsx`, and `StatsCards.tsx`.
- Existing unreferenced `MembershipDistributionChart.tsx` and `RecentActivityFeed.tsx` were already removed by the D1 work in this worktree.

Component tree:
```
DashboardOverview
  DashboardHeader (static, isolated)
  PriorityList (static, isolated)
  KpiRow (static, isolated; financial period only)
  ActionCenter (static, isolated)
  owner only:
    AttendanceMini (visible-only lazy; isolated -> Suspense -> widget)
    MonthlyFinancialSummary (cache-only gate; visible-only lazy; isolated -> Suspense -> widget)
```

Behavior and accessibility:
- Owner-only finance/reminder/trend surfaces are absent for Receptionist; the monthly summary requires at least two cached months and labels each cache gap instead of presenting zeroes. A cached financial 403 hides cached money history too.
- Stats, financial KPIs, and the period switch are independent: Stats failure leaves finance visible; a 403 suppresses money; the selector changes only the financial KPI range. Refresh uses the existing hook.
- Priority text is localized with domain parameters. Severity has visible text as well as color, reminder titles are clamped with a title tooltip, segment CTAs prefetch on intent, and cached previews never request a list. WhatsApp links are rendered only after the HTTPS `wa.me` allow-list check.
- Attendance uses one Stats snapshot and a seven-day SVG only; labels/data summary localize Arabic digits and RTL bar order. Its count remains explicitly “so far” / non-final; the backend contract does not guarantee calendar-day or finalization semantics, so no client end-of-day timer or fabricated finalized count was added.
- Shared frames/labels use semantic sections and heading levels, keyboard-operable controls, visible focus, and error-only live announcements. Widget and route errors are localized; independent boundaries keep siblings mounted. Light/dark colors are tokenized with high-contrast text choices. Browser-based visual/contrast and CLS measurement was not run.

Removal register closed:
- R9 — removed the dashboard mock module and all mock data hooks/imports.
- R11 — deleted the whole-page `DashboardSkeleton`; loading is per-widget.
- R12 — deleted both dashboard Chart.js components. `chart.js` and `react-chartjs-2` remain in `package.json` and are still used by Expenses and Reports.
- R10's remaining superseded dashboard labels were removed from both locales after whole-source reference searches; labels still used by Reports or the shared navigation were retained.

Commands and verification:
- `npm test` → 18 files, 159 tests passed after removing the unused Dashboard expense-category reader and its redundant test.
- `npm run lint` → passed; 13 existing warnings, all outside dashboard files.
- `npx tsc --noEmit --pretty false` → repository-wide failure; filtering changed Dashboard, shared dashboard UI, and route error paths yielded 0 diagnostics.
- `npm run build` → optimized compilation succeeded; TypeScript then failed on existing errors in Attendance, Auth, Members, Reports, Subscriptions, Providers, and shared UI. No dashboard diagnostics were reported. No unrelated errors were changed.
- `git diff --check` → passed. Both locale JSON files parsed successfully. Source search found no dashboard Chart.js or mock imports; chart packages remain for other features.

Acceptance evidence:
- ACD-11/12/13 → priority links, owner/receptionist DOM separation, and allow-listed WhatsApp rendering in `overviewWidgets.test.tsx`.
- ACD-15/16 → fixed-height fallbacks for both lazy heights; statically imported top widgets and per-widget lazy Suspense boundaries in the composition.
- ACD-19/20 → Stats 500 / finance 403 isolation and localized loading, error+Retry, empty, all-clear, and brand-new states.
- ACD-21/22 → semantic markup, focus styles, SVG alternative/data summary, Arabic-number render and RTL geometry tests. Dark/light contrast was not browser-audited.
- ACD-23/24 → no dashboard mock/chart imports; unused dashboard UI and locale keys removed; lint passes.
- ACD-25/26/27 → sibling-preserving render boundary, rejected lazy import retry/remount, and route `error.tsx` reset behavior tested.

Open product limitation: the frozen Stats contract still leaves daily boundary, offline-sync inclusion, distinct-member vs record counting, and aggregate computation time unspecified. The UI reports the snapshot as non-final; owner/backend confirmation is still needed before claiming finalized daily attendance.

## Prompt D6 — Dashboard performance pass (2026-12-04)
Status: partial — bundle budget and render-isolation targets are verified. Lighthouse Core Web Vitals and browser CLS could not be measured in this environment; the standard production build still reaches the repository-wide TypeScript failure.

Files modified:
- `src/features/dashboard/hooks/useDashboardStats.ts`, `useDashboardFinancial.ts`, and `useDashboardDueReminders.ts` — return the raw TanStack Query result instead of spreading it, preserving tracked-property subscriptions.
- `src/features/dashboard/screens/overview/widgets/PriorityList.tsx`, `KpiRow.tsx`, and `AttendanceMini.tsx` — consume only the query result properties needed by each widget; KPI freshness uses `dataUpdatedAt`.
- `src/features/dashboard/__tests__/overviewWidgets.test.tsx` and `queryLayer.test.tsx` — verify widget render counts, priority paint timing, and reserved/loaded lazy-widget heights.
- This implementation log.

Bundle measurements (Webpack production output; byte counts are uncompressed unless noted):

| Measurement | D1 baseline | D6 | Change |
|---|---:|---:|---:|
| Overview first-load JS | 1,066,262 B (34 scripts) | 1,046,529 B (33 scripts) | -19,733 B (-1.85%) |
| Overview route-only JS | 70,973 B (5 scripts) | 36,667 B (2 scripts) | -34,306 B (-48.34%) |
| Route-only gzip | Not recorded | 11,574 B (11.30 KiB) | Within the 35 KB gzip budget |
| First-load gzip | Not recorded | 331,494 B (323.72 KiB) | No baseline comparison available |

Route-only assets are the overview scripts not shared with the other static `/dashboard/*` pages. The current route output contains Next.js/React, TanStack Query, Mantine, i18next/react-i18next, and react-icons code. The route's lazy manifest includes the AttendanceMini chunk (10,283 B raw / 3,656 B gzip) and MonthlyFinancialSummary chunk (1,719 B / 810 B). `chart.js`, `react-chartjs-2`, and `mockDashboardData.ts` are absent from the overview route; Chart.js packages remain installed for Expenses and Reports. The route-only size meets the budget; the baseline did not record gzip values, so no gzip delta is claimed.

Profiler and paint evidence (`React.Profiler` assertions in `overviewWidgets.test.tsx`):

| Update | PriorityList | ActionCenter | AttendanceMini | KpiRow |
|---|---:|---:|---:|---:|
| Financial-only refetch | 0 commits | 0 commits | 0 commits | 1 commit |
| Changed Stats snapshot | 1 commit | 1 commit | 1 commit | 1 commit |

Before the query-result change, a financial-only refetch caused one PriorityList commit. Returning raw query results removed that unrelated subscription; no additional memoization was justified. The test also resolves Stats while finance is still pending and verifies that the Stats-backed priorities render immediately.

Layout and resilience:
- Tests confirm lazy fallback and loaded widget classes reserve matching 360 px and 440 px heights. These assertions reduce expected shift but are not a browser CLS measurement.
- A browser attempt reached the 360 px attendance slot, but the attendance card did not finish loading in that run; actual lazy-load CLS and visual light/dark contrast remain unmeasured. Lighthouse/Chrome tooling was unavailable, so Performance, LCP, CLS, and INP/TBT have no measured values.
- Manual remeasurement: run the production measurement build, serve it with `next start`, authenticate as an owner, open `/dashboard/overview` in Chrome DevTools Lighthouse using Mobile mode and default throttling, and save the report. Record Performance, LCP, CLS, and TBT from repeated runs; measure INP separately with an interaction trace or real-user field data (Lighthouse lab TBT is not INP). Also profile a financial-only refetch and a Stats refresh with React Profiler, and compare the route's emitted scripts and gzip sizes to the table above.
- No performance target was changed. Above-the-fold static imports, visible-only lazy widgets, per-widget boundaries, and the route-level last-resort error boundary were retained; no whole-page fallback, broad memoization, or metric workaround was added.

Commands and verification:
- Measurement build `npm run build -- --webpack` with TypeScript build errors temporarily ignored for measurement → completed and generated `/dashboard/overview`; the temporary config change was restored. The normal `npm run build` remains blocked after compilation by existing repository-wide TypeScript errors outside Dashboard.
- `npm test` → 18 files, 161 tests passed.
- `npm run lint` → passed with 13 existing warnings outside Dashboard.
- `tsc --noEmit --pretty false` → repository-wide diagnostics; filtering Dashboard widgets, shared dashboard UI, and the overview route boundary produced no diagnostics.
- `git diff --check` → passed.

Acceptance evidence:
- ACD-14 → current route-only gzip is 11,574 B, below 35 KB; emitted scripts exclude Chart.js and the deleted mock module.
- ACD-17 → Profiler tests show no priority, action-center, or attendance commits on financial-only refetch; Stats refresh counts are recorded above.
- ACD-18 → Stats-backed priority renders before the pending financial source resolves.
- ACD-25..27 → existing D5 tests cover sibling-preserving widget boundaries, rejected lazy-import retry/remount, and route-level recovery; D6 did not alter those paths.

Open measurement gaps: Lighthouse metrics and real-browser CLS are not available in this environment. The performance budgets remain unchanged pending those measurements.

### Final sign-off checklist (AI fills at the end)
- [ ] ACD-01 … ACD-24 each mapped to a test or a documented measurement
- [ ] Owner cold load = 3 requests, Receptionist = 1, return = 0 (counted)
- [ ] No chart library / mock data in the overview route (bundle evidence)
- [ ] Registry matrix test passes; scattered invalidations migrated; wasteful ones removed
- [ ] Priority engine tests cover every rule, ordering, role filtering, all-clear, brand-new
- [ ] WhatsApp allow-list test passes
- [ ] RTL (Arabic digits) + dark mode verified
- [ ] en.json and ar.json updated; removed keys proven unused
- [ ] `npm run lint`, `next build`, `npm test` pass
- [ ] Baseline vs final numbers recorded (JS KB, LCP, CLS)
- [ ] Open decisions D1–D9 reported with the defaults actually used

## Follow-up — API envelope, retry, and overview controls

- **Finding:** `apiRequest` returns the parsed response body unchanged. The Stats Network contract is `{ success, message, data: { active_members, today_attendance, segmentation, attendance_trend } }`; the prior query treated that envelope as the Stats object. Temporary raw/normalized logging during the contract-fixture test showed `data.active_members: 25` and `data.segmentation.new: 5` in the raw response, then `active_members: 25` and `segmentation.new: 5` in the normalized result. The UI test would fail if components read one level above `data`.
- **Fix:** Added the shared `unwrapApiEnvelope` boundary and endpoint-specific validation for Stats, Reports financial summary, reminders, Expenses list, and Expenses monthly summary. Components/hooks consume validated normalized data only. Invalid/missing Stats fields (including non-finite or negative counts) now fail the query into its existing localized error + Retry state rather than reaching number formatting as `undefined`/`NaN`. Temporary logging was removed.
- **Monthly Expenses evidence:** The supplied December 2026 fixture has category strings totaling `15035.00`; the normalizer sums minor units, zero-fills `other`, and reports `maintenance` as the top category (`10000.00`, 66.5%). It does not trust the JSON `total_expenses` number for the computed total. The existing real-query composition test covers the envelope and summary UI.
- **Retry:** Dashboard Stats, financial summary, and due reminders retry one time for HTTP 5xx and do not retry 4xx or response-shape errors. The widget test observes two requests for an initial finance 500, then recovery on its manual Retry; the existing 403 test observes one request.
- **Controls:** The period switcher and the two header links were present in the prior D5 implementation. The switcher was introduced in response to the D5 prompt, which requested it despite ADR-D10 explicitly removing it; the latest instruction resolves that conflict in favor of ADR-D10. The member/check-in links were added by that same prior D5 implementation. These files are uncommitted in this worktree, so Git does not provide a separate author attribution. Removed both links and the switcher, their now-unused UI primitive, and the unused locale labels. A previously selected uncached Today/Week range could request one extra financial-summary range per selection; it did not refetch Stats or reminders. The links did not call Dashboard APIs, though Next may prefetch destination route code/RSC data; no production browser capture was available to count such framework requests. Month KPIs remain on the full Cairo-month key.
- **Backend experiment / production capture:** The local backend URL is configured, but this run had no authenticated owner browser session and the required standard production build did not complete. Therefore `to=today` versus a past full-month success, the live cold-load network list, and screenshots were not measured. No response was inferred and no query-range/contract change was made. Owner cold-load (Stats + full-month financial summary + due reminders = 3) and receptionist Stats-only behavior remain covered by query-layer MSW tests.
- **Verification:** `npm test` passes (20 files, 168 tests). `npm run lint` exits successfully with existing warnings outside this change. `npm run build` compiles the optimized application, then fails during repository-wide TypeScript checking in unrelated files (including Attendance, Auth, and shared UI/storage); the changed Dashboard/API files have no diagnostics in that output. Since no valid production build was produced, `next start` and real-backend validation were not run.
