# System Design — Automatic Administrative Reminders

## 1. Overview
The **Automatic Administrative Reminders** feature (Feature 10) extends the Gym Management System's Owner-only Reminders module by automatically deriving and syncing recurring operational reminders from **Expenses** (`rent`, `salaries`), **Staff**, and **Equipment Maintenance** (`next_maintenance_due`), while preserving manual reminder creation.

## 2. Functional Requirements
1. **Role-Based Access Control (RBAC)**:
   - Only authenticated `owner` users can view (`GET /api/reminders`) or create (`POST /api/reminders`) reminders.
   - Multi-tenant isolation is enforced by the backend via `gym_id` from the JWT token.
2. **Automatic Reminder Sources**:
   - **Rent (`expenses` where `category = 'rent'`)**: Derives `"Rent Payment Due"` with `due_date = latestRent.expense_date + 1 calendar month` (clamped to valid month-end dates).
   - **Staff Salaries (`expenses` where `category = 'salaries'` + `staff`)**: Derives `"Staff Salaries Due"` with `due_date = latestSalary.expense_date + 1 calendar month`, enriched with active staff count from `GET /api/staff`.
   - **Equipment Maintenance (`equipment`)**: Derives `"Equipment Maintenance: <name>"` for any equipment with `maintenance_status` in `['overdue', 'due_soon']` and a valid `next_maintenance_due` date.
3. **Manual Reminder Creation**:
   - Owners can create custom reminders with `title` (required), `due_date` (`YYYY-MM-DD`, past-due allowed), and `reminder_note` (optional).
4. **Status & Ordering**:
   - Status (`due` vs `upcoming`) is computed dynamically by the backend using `Africa/Cairo` timezone.
   - Reminders are displayed ordered by `due_date` ascending, with status tabs (`All`, `Due / Overdue`, `Upcoming`) and instant client-side search.

## 3. Architecture & Data Flow
```
[Expenses Cache] ──┐
[Equipment Cache] ─┼─► deriveAutoReminders() ─► Dedupe against GET /api/reminders
[Staff Cache] ─────┘                                    │
                                                        ▼ (only new candidates)
                                               useAutoReminderSync()
                                                        │ (bounded chunks of 3)
                                                        ▼
                                               POST /api/reminders (Next.js Route)
                                                        │
                                                        ▼
                                               Backend /reminders + reminderChanged()
```

### Key Components
- **`src/app/api/reminders/route.ts`**: Next.js API route handler supporting `GET` (with `status` validation) and `POST` (owner-only, validates `title`, `due_date`, `reminder_note`, proxies to backend `/reminders`).
- **`src/features/reminders/api/remindersQueries.ts`**: TanStack Query hooks (`useRemindersQuery`, `dueRemindersQueryOptions`, `useCreateReminderMutation`) with `unwrapApiEnvelope` and `reminderChanged` invalidation.
- **`src/features/reminders/utils/autoReminders.ts`**: Pure derivation & deduplication engine (`deriveAutoReminders`, `addOneMonthCalendarDate`, `buildReminderDedupeKey`).
- **`src/features/reminders/hooks/useAutoReminderSync.ts`**: Orchestrates cache reuse, in-flight deduplication (`useRef<Set<string>>`), and bounded-concurrency syncing.
- **`src/features/reminders/screens/Reminders/index.tsx`**: Production UI with KPI summary, status tabs, search, accessible create modal, and sync status/retry banner.

## 4. TanStack Query & Memory Management
- **Cache Reuse**: `useAutoReminderSync` subscribes to `useExpensesQuery({ category: 'rent', page: 1 })`, `useExpensesQuery({ category: 'salaries', page: 1 })`, `useEquipmentQuery()`, and `useStaffQuery()`. If the owner already visited those tabs, TanStack Query serves cached data immediately (`staleTime: 5m`, `gcTime: 30m`) with zero duplicate network requests.
- **Zero Cache Bloat**: Derived candidates are computed in `useMemo` rather than stored in a separate QueryClient cache entry, keeping memory footprint minimal.
- **Targeted Invalidation**: `useCreateReminderMutation` calls `reminderChanged(queryClient)` to invalidate only `['reminders', 'list']` and `['reminders', 'due']`.

## 5. Edge Cases & Production Safeguards
- **Month-End Clamping**: `2026-01-31` + 1 month → `2026-02-28` (and `2024-02-29` in leap years).
- **Double-Submit / StrictMode Protection**: `inFlightKeysRef` (`Set<string>`) prevents duplicate `POST` requests during React 19 StrictMode double-mounts or rapid re-renders.
- **Partial Batch Failure**: Bounded chunks (`CHUNK_SIZE = 3`) with `Promise.allSettled` ensure one failed `POST` does not block other reminders, surfacing a retry banner to the user.
