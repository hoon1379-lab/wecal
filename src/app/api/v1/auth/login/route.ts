import { loginWithEmail } from "@/lib/accounts";
import { writeSessionToken } from "@/lib/session";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    email?: string;
    password?: string;
    autoLogin?: boolean;
  };
  const result = await loginWithEmail(body.email ?? "", body.password ?? "");
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  await writeSessionToken(result.token, body.autoLogin !== false);
  return Response.json({ ok: true, name: result.name, provider: result.provider });
}
