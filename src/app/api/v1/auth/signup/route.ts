import { signUpAccount } from "@/lib/repository";
import { writeSessionToken } from "@/lib/session";

export async function POST(request: Request) {
  const body = (await request.json()) as { provider?: string; name?: string };
  const result = await signUpAccount(body.provider ?? "", body.name ?? "");
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  await writeSessionToken(result.token);
  return Response.json({ ok: true, name: result.name, provider: result.provider });
}
