// New Version

import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getBackendUrl } from '@/server/backend/api-client';
import {
  clearAuthCookies,
  getSetCookieValue,
  setAccessTokenCookie,
  setRefreshTokenCookie,
} from '@/server/auth/cookies';

export async function POST() {
  const backendUrl = getBackendUrl('/auth/refresh');
  if (!backendUrl) {
    const response = NextResponse.json(
      { message: 'Backend API is not configured.' },
      { status: 503 }
    );
    clearAuthCookies(response);
    return response;
  }

  // 1. اقرا الـ refresh_token من الـ HttpOnly cookie
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get('refresh_token')?.value;

  if (!refreshToken) {
    const response = NextResponse.json(
      { message: 'Refresh token is missing.' },
      { status: 401 }
    );
    clearAuthCookies(response);
    return response;
  }

  // 2. أبعت للباك إند
  // ملاحظة: الباك إند بتاعك بيقرا الـ refresh_token من الـ Cookie،
  // فبنبعته في الـ Cookie header
  const backendRes = await fetch(backendUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Cookie': `refresh_token=${refreshToken}`,
    },
  });

  const data = await backendRes.json();

  // 3. لو فشل، رجّع الخطأ
  if (!backendRes.ok) {
    const errorResponse = NextResponse.json(data, { status: backendRes.status });
    clearAuthCookies(errorResponse);
    return errorResponse;
  }

  const accessToken = data?.data?.access_token;
  const expiresIn = Number(data?.data?.expires_in);
  if (!accessToken || !Number.isFinite(expiresIn) || expiresIn <= 0) {
    const errorResponse = NextResponse.json(
      { message: 'The refresh response did not include a valid access token and expiry.' },
      { status: 502 },
    );
    clearAuthCookies(errorResponse);
    return errorResponse;
  }

  const response = NextResponse.json({
    success: data.success,
    message: data.message,
    data: {
      token_type: data.data.token_type,
      expires_in: data.data.expires_in,
    },
  });
  response.cookies.delete('token');
  setAccessTokenCookie(response, accessToken, expiresIn);

  const rotatedRefreshToken = getSetCookieValue(backendRes, 'refresh_token');
  if (rotatedRefreshToken) setRefreshTokenCookie(response, rotatedRefreshToken);

  return response;
}