import { findAccountByToken } from "@/lib/accounts";
import { selectBillingPlan } from "@/lib/billing";
import { readSessionToken } from "@/lib/session";

export async function POST(request: Request) {
  const token = await readSessionToken();
  const account = token ? await findAccountByToken(token) : null;
  if (!account) {
    return Response.json({ error: "가입한 뒤 이용권을 고를 수 있습니다." }, { status: 401 });
  }
  const body = (await request.json()) as { plan?: string };
  const result = await selectBillingPlan(body.plan ?? "");
  if ("error" in result && result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
}
