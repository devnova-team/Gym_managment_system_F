export function noStoreResponse(response: Response) {
    response.headers.set('cache-control', 'no-store');
    return response;
}

export function methodNotAllowed() {
    return noStoreResponse(new Response(null, {
        status: 405,
        headers: { Allow: 'GET' },
    }));
}
