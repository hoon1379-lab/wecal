import { resetPasswordWithEmail } from "@/lib/accounts";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    email?: string;
    code?: string;
    password?: string;
    passwordConfirm?: string;
  };
  const result = await resetPasswordWithEmail({
    email: body.email ?? "",
    code: body.code ?? "",
    password: body.password ?? "",
    passwordConfirm: body.passwordConfirm ?? "",
  });
  if ("error" in result) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
}
