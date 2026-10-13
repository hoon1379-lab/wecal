import { signUpWithEmail } from "@/lib/accounts";
import { writeSessionToken } from "@/lib/session";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    name?: string;
    email?: string;
    password?: string;
    passwordConfirm?: string;
    phone?: string;
  };
  const result = await signUpWithEmail({
    name: body.name ?? "",
    email: body.email ?? "",
    password: body.password ?? "",
    passwordConfirm: body.passwordConfirm ?? "",
    phone: body.phone ?? "",
  });
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  await writeSessionToken(result.token);
  return Response.json({ ok: true, name: result.name, provider: result.provider });
}
