import { inviteMemberApp } from "@/lib/repository";

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = (await request.json()) as { name: string };
  const result = await inviteMemberApp(id, body.name);
  return Response.json(result);
}
