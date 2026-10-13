import { sendResetPasswordCode, sendSignupEmailCode } from "@/lib/accounts";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    purpose?: string;
    name?: string;
    email?: string;
    password?: string;
    passwordConfirm?: string;
    phone?: string;
    birthDate?: string;
  };
  if (body.purpose === "reset_password") {
    const result = await sendResetPasswordCode(body.email ?? "");
    if (!result.ok) {
      return Response.json({ error: result.error, retryAfter: result.retryAfter }, { status: 400 });
    }
    return Response.json(result);
  }
  const result = await sendSignupEmailCode({
    name: body.name ?? "",
    email: body.email ?? "",
    password: body.password ?? "",
    passwordConfirm: body.passwordConfirm ?? "",
    phone: body.phone ?? "",
    birthDate: body.birthDate ?? "",
  });
  if (!result.ok) {
    return Response.json({ error: result.error, retryAfter: result.retryAfter }, { status: 400 });
  }
  return Response.json(result);
}
