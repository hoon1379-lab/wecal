import { updateEventApp } from "@/lib/repository";
import type { UpdateEventInput } from "@/lib/types";

export async function PATCH(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = (await request.json()) as UpdateEventInput;
  const result = await updateEventApp(id, body);
  if ("error" in result && result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
}
