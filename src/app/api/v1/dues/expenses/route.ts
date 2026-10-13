import { withSession } from "@/lib/api-session";
import { addDuesExpenseApp } from "@/lib/repository";

export const POST = withSession(async (request: Request) => {
  const body = (await request.json()) as {
    calendarId?: string;
    title?: string;
    amount?: number;
    spentOn?: string;
    memo?: string;
  };
  const result = await addDuesExpenseApp({
    calendarId: body.calendarId ?? "",
    title: body.title ?? "",
    amount: Number(body.amount),
    spentOn: body.spentOn ?? "",
    memo: body.memo,
  });
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json(result);
});
