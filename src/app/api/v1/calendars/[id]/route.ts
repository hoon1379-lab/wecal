import { renameCalendarApp } from "@/lib/repository";

export async function PATCH(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = (await request.json()) as { name?: string };
  const result = await renameCalendarApp(id, body.name ?? "");
  if ("error" in result && result.error) {
    return Response.json(result, { status: 400 });
  }
  return Response.json(result);
}
