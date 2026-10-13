import { withSession } from "@/lib/api-session";
import { deleteEventApp, updateEventApp } from "@/lib/repository";
import type { SeriesScope, UpdateEventInput } from "@/lib/types";

function readScope(value: string | null | undefined): SeriesScope {
  if (value === "future" || value === "all" || value === "this") return value;
  return "this";
}

export const PATCH = withSession(async (
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const { id } = await ctx.params;
  const body = (await request.json()) as UpdateEventInput;
  const result = await updateEventApp(id, { ...body, scope: readScope(body.scope) });
  if ("conflict" in result && result.conflict) {
    return Response.json(result, { status: 409 });
  }
  if ("error" in result && result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
});

export const DELETE = withSession(async (
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) => {
  const { id } = await ctx.params;
  const scope = readScope(new URL(request.url).searchParams.get("scope"));
  const result = await deleteEventApp(id, scope);
  if ("error" in result && result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json(result);
});
