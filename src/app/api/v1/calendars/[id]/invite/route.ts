import { withSession } from "@/lib/api-session";
import { inviteMemberApp } from "@/lib/repository";

export const POST = withSession(async (
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const { id } = await ctx.params;
  const body = (await request.json()) as { name: string };
  const result = await inviteMemberApp(id, body.name);
  return Response.json(result);
});
