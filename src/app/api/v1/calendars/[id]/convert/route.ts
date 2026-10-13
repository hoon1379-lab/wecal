import { withSession } from "@/lib/api-session";
import { convertToClubApp } from "@/lib/repository";

export const POST = withSession(async (
  _request: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const { id } = await ctx.params;
  const result = await convertToClubApp(id);
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json(result);
});
