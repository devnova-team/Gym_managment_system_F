import { useId } from 'react';

export type MiniBarValue = {
    date: string;
    total: number;
    progress: 'past-reported' | 'in-progress';
};

export type MiniBarGeometry = {
    date: string;
    total: number;
    progress: MiniBarValue['progress'];
    x: number;
    y: number;
    width: number;
    height: number;
};

const VIEW_WIDTH = 350;
const VIEW_HEIGHT = 140;
const CHART_TOP = 12;
const CHART_BOTTOM = 106;
const CHART_HEIGHT = CHART_BOTTOM - CHART_TOP;
const BAR_WIDTH = 26;
const BAR_GAP = 22;

export function buildMiniBarGeometry(
    days: readonly MiniBarValue[],
    isRTL = false,
): MiniBarGeometry[] {
    const orderedDays = isRTL ? [...days].reverse() : [...days];
    const max = Math.max(1, ...orderedDays.map(({ total }) => total));

    return orderedDays.map((day, index) => {
        const height = Math.max(2, (Math.max(0, day.total) / max) * CHART_HEIGHT);
        return {
            ...day,
            x: 7 + index * (BAR_WIDTH + BAR_GAP),
            y: CHART_BOTTOM - height,
            width: BAR_WIDTH,
            height,
        };
    });
}

type MiniBarsProps = {
    days: readonly MiniBarValue[];
    average?: number;
    isRTL: boolean;
    label: string;
    dataSummary: string;
};

export function MiniBars({ days, average, isRTL, label, dataSummary }: MiniBarsProps) {
    const id = useId();
    const geometry = buildMiniBarGeometry(days, isRTL);
    const max = Math.max(1, ...days.map(({ total }) => total));
    const averageY = average === undefined
        ? null
        : CHART_BOTTOM - (Math.min(average, max) / max) * CHART_HEIGHT;

    return (
        <figure className="min-w-0">
            <svg
                viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
                role="img"
                aria-labelledby={`${id}-title ${id}-description`}
                className="block h-auto w-full overflow-visible"
                direction={isRTL ? 'rtl' : 'ltr'}
            >
                <title id={`${id}-title`}>{label}</title>
                <desc id={`${id}-description`}>{dataSummary}</desc>
                {averageY !== null && (
                    <line
                        x1="0"
                        x2={VIEW_WIDTH}
                        y1={averageY}
                        y2={averageY}
                        stroke="var(--dashboard-chart-average)"
                        strokeDasharray="5 4"
                        strokeWidth="2"
                    />
                )}
                {geometry.map((bar) => (
                    <g key={bar.date}>
                        <rect
                            x={bar.x}
                            y={bar.y}
                            width={bar.width}
                            height={bar.height}
                            rx="5"
                            fill={bar.progress === 'in-progress'
                                ? 'var(--dashboard-chart-today)'
                                : 'var(--dashboard-chart-complete)'}
                        />
                        <text
                            x={bar.x + bar.width / 2}
                            y={VIEW_HEIGHT - 8}
                            textAnchor="middle"
                            className="fill-[var(--dashboard-widget-muted)] text-[10px]"
                        >
                            {new Intl.DateTimeFormat(isRTL ? 'ar-EG' : 'en-EG', {
                                month: 'numeric',
                                day: 'numeric',
                                timeZone: 'UTC',
                            }).format(new Date(`${bar.date}T12:00:00Z`))}
                        </text>
                    </g>
                ))}
            </svg>
            <figcaption className="dashboard-widget-muted sr-only">{dataSummary}</figcaption>
        </figure>
    );
}
