import { withSession } from "@/lib/api-session";
import { pokeSplitApp } from "@/lib/repository";

export const POST = withSession(async (
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const { id } = await ctx.params;
  const body = (await request.json()) as {
    memberIds?: string[];
    total?: number;
    people?: number;
    bankName?: string;
    bankAccount?: string;
    bankHolder?: string;
    saveAccount?: boolean;
  };
  const result = await pokeSplitApp({
    eventId: id,
    memberIds: Array.isArray(body.memberIds) ? body.memberIds : [],
    total: Number(body.total) || 0,
    people: Number(body.people) || 0,
    bankName: body.bankName ?? "",
    bankAccount: body.bankAccount ?? "",
    bankHolder: body.bankHolder ?? "",
    saveAccount: Boolean(body.saveAccount),
  });
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json({ ok: true, ...result });
});
