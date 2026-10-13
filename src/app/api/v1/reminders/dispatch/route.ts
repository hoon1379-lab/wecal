import { findAccountByToken } from "@/lib/accounts";
import { dispatchDueReminders } from "@/lib/reminders";
import { readSessionToken } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";
import { cronAuthorized } from "@/lib/toss";

async function run(request: Request) {
  if (!cronAuthorized(request)) {
    if (isSupabaseConfigured()) {
      const token = await readSessionToken();
      const account = token ? await findAccountByToken(token) : null;
      if (!account) {
        return Response.json({ error: "알림 발송 권한이 없습니다." }, { status: 401 });
      }
    }
  }
  const result = await dispatchDueReminders();
  return Response.json(result);
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
