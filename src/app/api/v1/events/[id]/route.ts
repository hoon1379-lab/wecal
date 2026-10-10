import { deleteEventApp, updateEventApp } from "@/lib/repository";
import type { UpdateEventInput } from "@/lib/types";

export async function PATCH(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = (await request.json()) as UpdateEventInput;
  const result = await updateEventApp(id, body);
  if ("conflict" in result && result.conflict) {
    return Response.json(result, { status: 409 });
  }
  if ("error" in result && result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
}

export async function DELETE(
  _request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const result = await deleteEventApp(id);
  if ("error" in result && result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
}
