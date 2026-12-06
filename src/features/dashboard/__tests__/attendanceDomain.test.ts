import { describe, expect, it } from 'vitest';
import { buildAttendanceWindow } from '@/features/dashboard/domain/attendance';

const NOW = new Date('2026-06-07T12:00:00Z');

describe('buildAttendanceWindow', () => {
    it('maps input by date, fills missing days with zero, ignores extras, and sorts ascending', () => {
        const result = buildAttendanceWindow([
            { date: '2026-06-07', total: 99 },
            { date: '2026-06-04', total: 4 },
            { date: '2026-05-30', total: 100 },
            { date: '2026-06-03', total: 3 },
            { date: '2026-06-05', total: 5 },
            { date: '2026-06-06', total: 6 },
        ], NOW);

        expect(result.days).toEqual([
            { date: '2026-06-01', total: 0, progress: 'past-reported' },
            { date: '2026-06-02', total: 0, progress: 'past-reported' },
            { date: '2026-06-03', total: 3, progress: 'past-reported' },
            { date: '2026-06-04', total: 4, progress: 'past-reported' },
            { date: '2026-06-05', total: 5, progress: 'past-reported' },
            { date: '2026-06-06', total: 6, progress: 'past-reported' },
            { date: '2026-06-07', total: 99, progress: 'in-progress' },
        ]);
        expect(result.completedDayAverage).toMatchObject({
            status: 'ready',
            average: 3,
            observedDays: 4,
            completedDays: 6,
            yesterday: 6,
        });
    });

    it('reports insufficient data below the configured observed-day minimum', () => {
        const result = buildAttendanceWindow([
            { date: '2026-06-04', total: 4 },
            { date: '2026-06-05', total: 5 },
            { date: '2026-06-06', total: 6 },
        ], NOW);

        expect(result.completedDayAverage).toEqual({
            status: 'insufficient-data',
            observedDays: 3,
            completedDays: 6,
        });
    });

    it('uses the Cairo calendar date around midnight', () => {
        const beforeMidnight = buildAttendanceWindow([], new Date('2026-01-03T21:59:00Z'));
        const afterMidnight = buildAttendanceWindow([], new Date('2026-01-03T22:00:00Z'));

        expect(beforeMidnight.days.at(-1)?.date).toBe('2026-01-03');
        expect(afterMidnight.days.at(-1)?.date).toBe('2026-01-04');
    });
});
