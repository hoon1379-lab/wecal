import { setCalendarBankApp } from "@/lib/repository";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = (await request.json()) as {
    bankName?: string;
    bankAccount?: string;
    bankHolder?: string;
  };
  const result = await setCalendarBankApp(id, {
    bankName: body.bankName ?? "",
    bankAccount: body.bankAccount ?? "",
    bankHolder: body.bankHolder ?? "",
  });
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json(result);
}
