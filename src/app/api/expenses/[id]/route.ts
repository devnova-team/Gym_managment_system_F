const noStore405 = () => new Response(null, {
    status: 405,
    headers: {
        Allow: '',
        'Cache-Control': 'no-store',
    },
});

export function GET() {
    return noStore405();
}

export function POST() {
    return noStore405();
}

export function PUT() {
    return noStore405();
}

export function PATCH() {
    return noStore405();
}

export function DELETE() {
    return noStore405();
}

export function OPTIONS() {
    return noStore405();
}

export function HEAD() {
    return noStore405();
}
