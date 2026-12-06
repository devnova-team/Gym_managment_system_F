import { isRealCalendarDate, todayInCairo } from '@/shared/utils/date';
import type { AttendanceTrendEntry } from '@/features/dashboard/types';
import { MIN_TREND_DAYS } from '@/features/dashboard/domain/config';

const WINDOW_DAYS = 7;

export type AttendanceWindowDay = {
    date: string;
    total: number;
    progress: 'past-reported' | 'in-progress';
};

export type CompletedDayAverage =
    | {
        status: 'ready';
        average: number;
        observedDays: number;
        completedDays: number;
        yesterday: number;
    }
    | {
        status: 'insufficient-data';
        observedDays: number;
        completedDays: number;
    };

export type AttendanceWindow = {
    days: AttendanceWindowDay[];
    completedDayAverage: CompletedDayAverage;
};

function dateAtOffset(date: string, offset: number) {
    const value = new Date(`${date}T12:00:00Z`);
    value.setUTCDate(value.getUTCDate() + offset);
    return value.toISOString().slice(0, 10);
}

export function buildAttendanceWindow(
    trend: readonly AttendanceTrendEntry[] | null | undefined,
    now: Date = new Date(),
): AttendanceWindow {
    const today = todayInCairo(now);
    const firstDate = dateAtOffset(today, -(WINDOW_DAYS - 1));
    const lastCompletedDate = dateAtOffset(today, -1);
    const totalsByDate = new Map<string, number>();

    for (const entry of trend ?? []) {
        if (
            !entry
            || !isRealCalendarDate(entry.date)
            || entry.date < firstDate
            || entry.date > today
            || !Number.isFinite(entry.total)
            || entry.total < 0
        ) {
            continue;
        }
        totalsByDate.set(entry.date, entry.total);
    }

    const days = Array.from({ length: WINDOW_DAYS }, (_, index) => {
        const date = dateAtOffset(firstDate, index);
        return {
            date,
            total: totalsByDate.get(date) ?? 0,
            progress: date === today ? 'in-progress' as const : 'past-reported' as const,
        };
    });

    const completedDays = days.slice(0, -1);
    const observedDays = [...totalsByDate.keys()]
        .filter((date) => date <= lastCompletedDate)
        .length;

    if (observedDays < MIN_TREND_DAYS) {
        return {
            days,
            completedDayAverage: {
                status: 'insufficient-data',
                observedDays,
                completedDays: completedDays.length,
            },
        };
    }

    const sum = completedDays.reduce((total, day) => total + day.total, 0);
    return {
        days,
        completedDayAverage: {
            status: 'ready',
            average: sum / completedDays.length,
            observedDays,
            completedDays: completedDays.length,
            yesterday: completedDays[completedDays.length - 1].total,
        },
    };
}
