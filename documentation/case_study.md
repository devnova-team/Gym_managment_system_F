# Case Study — Automating Gym Operational Reminders

## 1. Problem Statement
Gym owners previously had to manually track recurring operational obligations—monthly rent, staff salaries, and equipment maintenance—across separate modules (Expenses, Staff, Equipment) and re-enter them into Administrative Reminders. Because the backend API (`POST /api/reminders`, `GET /api/reminders`) only stores manual reminders without an automated background cron job, owners risked missing critical payments or equipment servicing.

## 2. Solution: Hybrid Client-Side Derivation + Idempotent Sync
Instead of duplicating backend state or requiring a new backend microservice, we implemented a **hybrid auto-sync architecture** in the frontend:
1. **Reuse Existing TanStack Query Caches**: The Reminders feature reads from the same `expenses`, `equipment`, and `staff` query keys already used by their respective modules (`staleTime: 5m`, `gcTime: 30m`).
2. **Deterministic Derivation**:
   - Latest `rent` expense → `"Rent Payment Due"` (+1 calendar month).
   - Latest `salaries` expense + staff count → `"Staff Salaries Due"` (+1 calendar month).
   - Equipment with `maintenance_status` of `overdue` or `due_soon` → `"Equipment Maintenance: <name>"`.
3. **Idempotent Deduplication**: Candidates are normalized (`title.trim().toLowerCase() + '::' + due_date`) and compared against `GET /api/reminders` before any `POST` is issued, plus guarded by an in-flight `Set<string>` ref.

## 3. Performance & Memory Impact
- **Network**: Zero redundant fetches when navigating from Expenses, Staff, or Equipment to Reminders.
- **Memory**: Derived candidates live only in `useMemo` during render—no extra TanStack Query cache entries are allocated.
- **Concurrency**: Syncing runs in bounded chunks of 3 (`Promise.allSettled`) to avoid connection pool saturation.

## 4. Key Takeaways
- Enabling `POST /api/reminders` in the Next.js proxy route with strict `owner` RBAC and calendar-date validation closed the gap between the API documentation and the frontend.
- Pure derivation functions (`autoReminders.ts`) made the business logic 100% unit-testable without mocking network layers.
