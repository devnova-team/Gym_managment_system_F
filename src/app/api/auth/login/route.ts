import { NextResponse } from 'next/server';
import { getBackendUrl } from '@/server/backend/api-client';
import {
    getSetCookieValue,
    setAccessTokenCookie,
    setRefreshTokenCookie,
} from '@/server/auth/cookies';

export async function POST(request: Request) {
    const body = await request.json();
    const backendUrl = getBackendUrl('/auth/login');

    if (!backendUrl) {
        return NextResponse.json(
            { message: 'Backend API is not configured.' },
            { status: 503 },
        );
    }

    const backendResponse = await fetch(backendUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
        },
        body: JSON.stringify(body),
    });

    const data = await backendResponse.json();
    if (!backendResponse.ok) {
        return NextResponse.json(data, { status: backendResponse.status });
    }

    const accessToken = data?.data?.access_token;
    const expiresIn = Number(data?.data?.expires_in);
    if (!accessToken || !Number.isFinite(expiresIn) || expiresIn <= 0) {
        return NextResponse.json(
            { message: 'The authentication response did not include a valid access token and expiry.' },
            { status: 502 },
        );
    }

    const refreshToken = getSetCookieValue(backendResponse, 'refresh_token');
    const response = NextResponse.json({
        success: data.success,
        message: data.message,
        data: {
            token_type: data.data.token_type,
            expires_in: data.data.expires_in,
            gym_id: data.data.gym_id,
            role: data.data.role,
        },
    });

    response.cookies.delete('access_token');
    response.cookies.delete('refresh_token');
    response.cookies.delete('token');
    setAccessTokenCookie(response, accessToken, expiresIn);
    if (refreshToken) setRefreshTokenCookie(response, refreshToken);

    return response;
}
