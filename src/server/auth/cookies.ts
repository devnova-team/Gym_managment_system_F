import 'server-only';
import type { NextResponse } from 'next/server';

const authCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
};

export const getSetCookieValue = (response: Response, name: string) => {
    const prefix = `${name}=`;
    const setCookies = response.headers.getSetCookie();

    for (const cookie of setCookies) {
        const pair = cookie.split(';', 1)[0];
        if (pair.startsWith(prefix)) return pair.slice(prefix.length);
    }

    return null;
};

export const setAccessTokenCookie = (
    response: NextResponse,
    accessToken: string,
    expiresIn: number,
) => {
    response.cookies.set('access_token', accessToken, {
        ...authCookieOptions,
        maxAge: expiresIn,
    });
};

export const setRefreshTokenCookie = (response: NextResponse, refreshToken: string) => {
    response.cookies.set('refresh_token', refreshToken, {
        ...authCookieOptions,
        maxAge: 60 * 60 * 24 * 7,
    });
};

export const clearAuthCookies = (response: NextResponse) => {
    response.cookies.delete('access_token');
    response.cookies.delete('refresh_token');
    response.cookies.delete('token');
};
