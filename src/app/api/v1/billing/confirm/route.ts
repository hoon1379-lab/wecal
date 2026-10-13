import { withSession } from "@/lib/api-session";
import { findAccountByToken } from "@/lib/accounts";
import { confirmBillingAuth } from "@/lib/billing";
import { readSessionToken } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";

export const POST = withSession(async (request: Request) => {
  if (isSupabaseConfigured()) {
    const token = await readSessionToken();
    const account = token ? await findAccountByToken(token) : null;
    if (!account) {
      return Response.json({ error: "가입한 뒤 이용권을 결제할 수 있습니다." }, { status: 401 });
    }
  }
  const body = (await request.json()) as { authKey?: string; customerKey?: string };
  const result = await confirmBillingAuth({
    authKey: body.authKey ?? "",
    customerKey: body.customerKey ?? "",
  });
  if ("error" in result && result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
});
