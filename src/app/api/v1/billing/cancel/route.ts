import { withSession } from "@/lib/api-session";
import { findAccountByToken } from "@/lib/accounts";
import { cancelCalendarBilling } from "@/lib/billing";
import { readSessionToken } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";

export const POST = withSession(async (request: Request) => {
  if (isSupabaseConfigured()) {
    const token = await readSessionToken();
    const account = token ? await findAccountByToken(token) : null;
    if (!account) {
      return Response.json({ error: "가입한 뒤 이용권을 해지할 수 있습니다." }, { status: 401 });
    }
  }
  const body = (await request.json()) as { calendarId?: string };
  if (!body.calendarId) {
    return Response.json({ error: "이용권을 적용할 캘린더를 선택해 주세요." }, { status: 400 });
  }
  const result = await cancelCalendarBilling(body.calendarId);
  if ("error" in result && result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
});
