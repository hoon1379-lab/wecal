import { findAccountByToken } from "@/lib/accounts";
import { startBillingCheckout } from "@/lib/billing";
import { CHECKOUT_COOKIE } from "@/lib/billing-records";
import { readSessionToken } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";
import { cookies } from "next/headers";

function publicOrigin(request: Request, bodyOrigin?: string) {
  const allowed = (value: string) => {
    try {
      const parsed = new URL(value);
      if (!["http:", "https:"].includes(parsed.protocol)) return "";
      if (!parsed.hostname || parsed.hostname === "0.0.0.0") return "";
      return parsed.origin;
    } catch {
      return "";
    }
  };
  const fromBody = bodyOrigin ? allowed(bodyOrigin) : "";
  if (fromBody) return fromBody;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const proto = request.headers.get("x-forwarded-proto") ?? "http";
  const fromHost = host ? allowed(`${proto}://${host}`) : "";
  if (fromHost) return fromHost;
  return "http://127.0.0.1:43123";
}

export async function POST(request: Request) {
  if (isSupabaseConfigured()) {
    const token = await readSessionToken();
    const account = token ? await findAccountByToken(token) : null;
    if (!account) {
      return Response.json({ error: "가입한 뒤 이용권을 결제할 수 있습니다." }, { status: 401 });
    }
  }
  const body = (await request.json()) as { plan?: string; calendarId?: string; origin?: string };
  if (!body.calendarId) {
    return Response.json({ error: "이용권을 적용할 캘린더를 선택해 주세요." }, { status: 400 });
  }
  const origin = publicOrigin(request, body.origin);
  const result = await startBillingCheckout({
    calendarId: body.calendarId,
    planId: body.plan ?? "",
    origin,
  });
  if ("error" in result && result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  if (result.mode === "card") {
    (await cookies()).set(CHECKOUT_COOKIE, result.customerKey, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 30,
      secure: process.env.NODE_ENV === "production",
    });
  }
  return Response.json(result);
}
