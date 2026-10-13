import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "wecal_session";

const PUBLIC_API_PREFIXES = [
  "/api/v1/auth/login",
  "/api/v1/auth/signup",
  "/api/v1/auth/email",
  "/api/v1/auth/find-id",
  "/api/v1/auth/password",
  "/api/v1/auth/kakao/start",
  "/api/v1/auth/kakao/callback",
  "/api/v1/auth/logout",
  "/api/v1/auth/session",
  "/api/v1/support",
  "/api/v1/billing/renew",
  "/api/v1/reminders/dispatch",
];

function supabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

function isPublicApi(pathname: string) {
  return PUBLIC_API_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function proxy(request: NextRequest) {
  if (!supabaseConfigured()) return NextResponse.next();
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith("/api/v1/")) return NextResponse.next();
  if (isPublicApi(pathname)) return NextResponse.next();
  if (pathname === "/api/v1/push" && request.method === "GET") return NextResponse.next();
  if (!request.cookies.get(SESSION_COOKIE)?.value) {
    return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/api/v1/:path*",
};
