import { getState, inviteMember } from "@/lib/store";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = (await request.json()) as { name: string };
  const result = inviteMember(id, body.name);
  return Response.json({ ...result, state: getState() });
}
