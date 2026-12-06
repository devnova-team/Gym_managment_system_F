'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { nextCairoMidnight } from '@/shared/utils/date';

const DashboardClockContext = createContext<Date | null>(null);

export const DashboardClockProvider = ({ children }: { children: ReactNode }) => {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        const scheduleMidnightUpdate = () => {
            const current = new Date();
            setNow(current);
            const delay = Math.max(1, nextCairoMidnight(current).getTime() - current.getTime());
            timer = setTimeout(scheduleMidnightUpdate, delay);
        };

        const initial = new Date();
        timer = setTimeout(
            scheduleMidnightUpdate,
            Math.max(1, nextCairoMidnight(initial).getTime() - initial.getTime()),
        );
        return () => clearTimeout(timer);
    }, []);

    return (
        <DashboardClockContext.Provider value={now}>
            {children}
        </DashboardClockContext.Provider>
    );
};

export const useDashboardNow = () => {
    const now = useContext(DashboardClockContext);
    if (!now) throw new Error('Dashboard hooks require DashboardClockProvider.');
    return now;
};
