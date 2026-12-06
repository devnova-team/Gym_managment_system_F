import type { PriorityRuleId } from '@/features/dashboard/types';

// Owner-approved values: profit watch starts on day 10, attendance ratio is 0.70, and the cap is 5.
// The owner selected four trend days for D2; rule order follows Dashboard design §4.2.
export const PROFIT_WATCH_MIN_DAY = 10;
export const ATTENDANCE_DROP_RATIO = 0.70;
export const MIN_TREND_DAYS = 4;
export const MAX_PRIORITIES = 5;

export const PRIORITY_RULE_ORDER: Record<PriorityRuleId, number> = {
    expiring: 1,
    'reminders-due': 2,
    expired: 3,
    'net-loss': 4,
    inactive: 5,
    'new-no-visit': 6,
    quieter: 7,
};
