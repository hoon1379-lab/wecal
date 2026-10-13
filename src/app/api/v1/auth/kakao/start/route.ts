import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { kakaoAuthorizeUrl, isKakaoJsConfigured, isKakaoRestConfigured } from "@/lib/kakao-oauth";

function safeReturnTo(value: string | null) {
  if (value?.startsWith("/") && !value.startsWith("//")) return value;
  return "/app";
}

export async function GET(request: NextRequest) {
  const returnTo = safeReturnTo(request.nextUrl.searchParams.get("returnTo"));
  const origin = request.nextUrl.origin;
  if (isKakaoRestConfigured()) {
    const state = crypto.randomUUID();
    (await cookies()).set("wecal_kakao_oauth", `${state}::${returnTo}`, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return Response.redirect(kakaoAuthorizeUrl(origin, state));
  }
  const next = new URL("/auth/kakao", origin);
  next.searchParams.set("returnTo", returnTo);
  if (!isKakaoJsConfigured()) next.searchParams.set("mode", "demo");
  return Response.redirect(next);
}
