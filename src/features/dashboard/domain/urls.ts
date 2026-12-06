import type { DashboardSegment } from '@/features/dashboard/types';

const SEGMENT_PATHS: Record<DashboardSegment, string> = {
    new: '/dashboard/communication?segment=new',
    inactive: '/dashboard/communication?segment=inactive',
    expiring: '/dashboard/communication?segment=expiring',
    expired: '/dashboard/communication?segment=expired',
};

export function dashboardSegmentUrl(segment: DashboardSegment) {
    return SEGMENT_PATHS[segment];
}

export const DASHBOARD_REMINDERS_URL = '/dashboard/reminders';
export const DASHBOARD_EXPENSES_URL = '/dashboard/expenses';

export function validateWhatsAppUrl(value: unknown): string | null {
    if (typeof value !== 'string' || value.trim() === '') return null;

    try {
        const url = new URL(value);
        if (
            url.protocol !== 'https:'
            || url.hostname !== 'wa.me'
            || url.port !== ''
            || url.username !== ''
            || url.password !== ''
        ) {
            return null;
        }
        return url.toString();
    } catch {
        return null;
    }
}
