import { ensureInviteLinkApp } from "@/lib/repository";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const origin = new URL(request.url).origin;
  const result = await ensureInviteLinkApp(id, origin);
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json(result);
}
