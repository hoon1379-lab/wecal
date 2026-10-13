import { withSession } from "@/lib/api-session";
import { findAccountByToken } from "@/lib/accounts";
import { selectCalendarBillingPlan } from "@/lib/billing";
import { readSessionToken } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";
import { isTossConfigured } from "@/lib/toss";

export const POST = withSession(async (request: Request) => {
  if (isTossConfigured()) {
    return Response.json(
      { error: "이용권은 토스페이먼츠 카드 등록으로 결제합니다." },
      { status: 400 },
    );
  }
  if (isSupabaseConfigured()) {
    const token = await readSessionToken();
    const account = token ? await findAccountByToken(token) : null;
    if (!account) {
      return Response.json({ error: "가입한 뒤 이용권을 고를 수 있습니다." }, { status: 401 });
    }
  }
  const body = (await request.json()) as { plan?: string; calendarId?: string };
  if (!body.calendarId) {
    return Response.json({ error: "이용권을 적용할 캘린더를 선택해 주세요." }, { status: 400 });
  }
  const result = await selectCalendarBillingPlan(body.calendarId, body.plan ?? "");
  if ("error" in result && result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
});
