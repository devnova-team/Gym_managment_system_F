// New Version

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getBackendUrl } from "@/server/backend/api-client";
import { clearAuthCookies } from "@/server/auth/cookies";

export async function POST() {
  const backendUrl = getBackendUrl('/auth/logout');
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get("refresh_token")?.value;
  const accessToken = cookieStore.get("access_token")?.value;

  let upstreamStatus = 200;
  if (backendUrl && (refreshToken || accessToken)) {
    try {
      const headers = new Headers();
      if (refreshToken) headers.set("Cookie", `refresh_token=${refreshToken}`);
      if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

      const backendResponse = await fetch(backendUrl, {
        method: "POST",
        headers,
      });
      if (!backendResponse.ok) upstreamStatus = backendResponse.status;
    } catch {
      upstreamStatus = 502;
    }
  } else if (!backendUrl) {
    upstreamStatus = 503;
  }

  const response = NextResponse.json(
    { success: upstreamStatus === 200 },
    { status: upstreamStatus },
  );
  clearAuthCookies(response);
  return response;
}
