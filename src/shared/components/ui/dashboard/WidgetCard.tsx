import { useId, type ReactNode } from 'react';

type WidgetCardProps = {
    children: ReactNode;
    title?: string;
    headingLevel?: 2 | 3;
    labelledBy?: string;
    className?: string;
};

export function WidgetCard({
    children,
    title,
    headingLevel = 2,
    labelledBy,
    className = '',
}: WidgetCardProps) {
    const generatedId = useId();
    const headingId = labelledBy ?? (title ? generatedId : undefined);
    const Heading = headingLevel === 2 ? 'h2' : 'h3';

    return (
        <section
            aria-labelledby={headingId}
            className={`dashboard-widget min-w-0 p-4 sm:p-5 ${className}`.trim()}
        >
            {title && (
                <Heading id={headingId} className="mb-3 text-base font-bold sm:text-lg">
                    {title}
                </Heading>
            )}
            {children}
        </section>
    );
}
