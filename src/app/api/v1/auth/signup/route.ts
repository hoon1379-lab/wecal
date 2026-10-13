import { signUpWithEmail } from "@/lib/accounts";
import { isInviteToken } from "@/lib/invite";
import { writeSessionToken } from "@/lib/session";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    name?: string;
    email?: string;
    password?: string;
    passwordConfirm?: string;
    phone?: string;
    birthDate?: string;
    emailCode?: string;
    autoLogin?: boolean;
    inviteToken?: string;
  };
  const skipSharedJoin = isInviteToken(body.inviteToken);
  const result = await signUpWithEmail({
    name: body.name ?? "",
    email: body.email ?? "",
    password: body.password ?? "",
    passwordConfirm: body.passwordConfirm ?? "",
    phone: body.phone ?? "",
    birthDate: body.birthDate ?? "",
    emailCode: body.emailCode ?? "",
    skipSharedJoin,
  });
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  await writeSessionToken(result.token, body.autoLogin !== false);
  return Response.json({ ok: true, name: result.name, provider: result.provider });
}
