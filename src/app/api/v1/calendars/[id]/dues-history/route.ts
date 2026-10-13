import { withSession } from "@/lib/api-session";
import { setShareDuesHistoryApp } from "@/lib/repository";

export const POST = withSession(async (
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const { id } = await ctx.params;
  const body = (await request.json()) as { share?: boolean };
  const result = await setShareDuesHistoryApp(id, Boolean(body.share));
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json(result);
});
