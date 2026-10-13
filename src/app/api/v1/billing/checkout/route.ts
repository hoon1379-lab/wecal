import { withSession } from "@/lib/api-session";
import { findAccountByToken } from "@/lib/accounts";
import { getPendingBillingCheckout, startBillingCheckout } from "@/lib/billing";
import { CHECKOUT_COOKIE } from "@/lib/billing-records";
import { readSessionToken } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";
import { publicAppOrigin } from "@/lib/toss";
import { cookies } from "next/headers";

async function requireAccount() {
  if (!isSupabaseConfigured()) return null;
  const token = await readSessionToken();
  const account = token ? await findAccountByToken(token) : null;
  if (!account) {
    return Response.json({ error: "가입한 뒤 이용권을 결제할 수 있습니다." }, { status: 401 });
  }
  return null;
}

export const GET = withSession(async (request: Request) => {
  const denied = await requireAccount();
  if (denied) return denied;
  const customerKey = (await cookies()).get(CHECKOUT_COOKIE)?.value ?? "";
  if (!customerKey) {
    return Response.json({ error: "결제 준비를 찾지 못했습니다. 이용권 화면에서 다시 결제해 주세요." }, { status: 400 });
  }
  const origin = publicAppOrigin(request, new URL(request.url).searchParams.get("origin") ?? undefined);
  const result = await getPendingBillingCheckout({ customerKey, origin });
  if ("error" in result && result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
});

export const POST = withSession(async (request: Request) => {
  const denied = await requireAccount();
  if (denied) return denied;
  const body = (await request.json()) as { plan?: string; calendarId?: string; origin?: string };
  if (!body.calendarId) {
    return Response.json({ error: "이용권을 적용할 캘린더를 선택해 주세요." }, { status: 400 });
  }
  const origin = publicAppOrigin(request, body.origin);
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
});
