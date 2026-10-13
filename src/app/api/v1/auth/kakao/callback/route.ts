import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { linkKakaoAccount } from "@/lib/accounts";
import { exchangeKakaoCode, fetchKakaoProfile } from "@/lib/kakao-oauth";
import { readSessionToken, writeSessionToken } from "@/lib/session";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const stored = (await cookies()).get("wecal_kakao_oauth")?.value ?? "";
  const [expected, returnTo = "/app"] = stored.split("::");
  (await cookies()).delete("wecal_kakao_oauth");
  const fail = new URL("/auth/kakao", request.nextUrl.origin);
  fail.searchParams.set("error", "카카오 인증에 실패했습니다.");
  if (!code || !state || !expected || state !== expected) {
    return Response.redirect(fail);
  }
  try {
    const tokens = await exchangeKakaoCode(request.nextUrl.origin, code);
    const profile = await fetchKakaoProfile(tokens.access_token);
    const linked = await linkKakaoAccount({
      kakaoId: profile.kakaoId,
      name: profile.name,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      currentToken: await readSessionToken(),
    });
    if ("error" in linked) {
      fail.searchParams.set("error", linked.error ?? "카카오 인증에 실패했습니다.");
      return Response.redirect(fail);
    }
    await writeSessionToken(linked.token);
    const next = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/app";
    return Response.redirect(new URL(next, request.nextUrl.origin));
  } catch (error) {
    fail.searchParams.set(
      "error",
      error instanceof Error ? error.message : "카카오 인증에 실패했습니다.",
    );
    return Response.redirect(fail);
  }
}
