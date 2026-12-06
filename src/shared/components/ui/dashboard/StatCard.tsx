type StatCardProps = {
    label: string;
    value: string;
    delta?: string | null;
    hint?: string;
    description?: string;
};

export function StatCard({ label, value, delta, hint, description }: StatCardProps) {
    return (
        <article className="dashboard-widget min-w-0 p-4">
            <h3 className="dashboard-widget-muted text-sm font-semibold">{label}</h3>
            <p className="mt-2 break-words text-xl font-bold tabular-nums sm:text-2xl">{value}</p>
            {delta && <p className="mt-1 text-sm font-medium">{delta}</p>}
            {(hint || description) && (
                <p className="dashboard-widget-muted mt-1 text-xs">
                    {hint}
                    {hint && description ? ' · ' : ''}
                    {description}
                </p>
            )}
        </article>
    );
}
